// Package handoff lets authorized operators read and reply to Noeti chats and resume automation.
package handoff

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/kelindar/storage"
)

var (
	ErrForbidden = errors.New("Noeti handoff access denied")
	ErrConflict  = errors.New("Noeti handoff state changed")
	ErrInvalid   = errors.New("Noeti rejected the handoff request")
)

// Client is safe for concurrent use. Each HTTP request has a 20-second timeout.
type Client struct {
	base *url.URL
	key  string
	http http.Client
}

// New requires an HTTPS origin. Loopback HTTP is supported for local fixtures.
func New(baseURL, key string) (*Client, error) {
	base, err := url.Parse(strings.TrimSpace(baseURL))
	if err != nil || base.Hostname() == "" || base.User != nil || base.RawQuery != "" || base.ForceQuery || base.Fragment != "" ||
		(base.Path != "" && base.Path != "/") || strings.TrimSpace(key) == "" || strings.ContainsAny(key, "\r\n") {
		return nil, errors.New("Noeti requires a base origin and a service account key")
	}
	ip := net.ParseIP(base.Hostname())
	loopback := base.Hostname() == "localhost" || (ip != nil && ip.IsLoopback())
	if base.Scheme != "https" && !(base.Scheme == "http" && loopback) {
		return nil, errors.New("Noeti requires HTTPS")
	}
	return &Client{base: base, key: strings.TrimSpace(key), http: http.Client{
		Timeout:       20 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}, nil
}

// Entry is one visible customer, assistant or operator message in a response.
type Entry struct {
	ID            string
	ResponseID    string
	Sender        string
	At            time.Time
	Text          string
	Delivery      string
	DeliveryID    string
	DeliveryError string
}

type transcriptEntry struct {
	ID            string
	CreatedAt     time.Time
	Input         []message
	Output        []message
	OutputAuthor  string
	Delivery      string
	DeliveryID    string
	DeliveryError string
}

type message struct {
	Content []struct {
		Type string
		Text string
	}
}

func messageText(messages []message) string {
	var parts []string
	for _, msg := range messages {
		for _, part := range msg.Content {
			switch part.Type {
			case "text", "input_text", "output_text":
				if part.Text != "" {
					parts = append(parts, part.Text)
				}
			}
		}
	}
	return strings.Join(parts, "\n")
}

func (e transcriptEntry) input() Entry {
	return Entry{ID: e.ID + "/input", ResponseID: e.ID, Sender: "customer", At: e.CreatedAt, Text: messageText(e.Input)}
}

func (e transcriptEntry) output() Entry {
	entry := Entry{ID: e.ID + "/output", ResponseID: e.ID, Sender: "assistant", At: e.CreatedAt, Text: messageText(e.Output)}
	if e.OutputAuthor == "human" {
		entry.Sender, entry.Delivery, entry.DeliveryID, entry.DeliveryError = "operator", e.Delivery, e.DeliveryID, e.DeliveryError
	}
	return entry
}

// Transcript returns provider-ordered visible text, with input before output
// when both belong to the same response. The caller owns the returned slice. Partial results are discarded on error.
func (c *Client) Transcript(ctx context.Context, chat storage.URN, handoffID string) ([]Entry, error) {
	query := url.Values{"handoffId": {handoffID}, "limit": {"100"}}
	var entries []Entry
	seen := make(map[string]bool)
	for {
		var page struct {
			Items []transcriptEntry
			Next  string
		}
		if err := c.call(ctx, http.MethodGet, chat, "transcript", query, nil, &page); err != nil {
			return nil, err
		}
		for _, item := range page.Items {
			if item.ID == "" {
				return nil, errors.New("Noeti transcript entry has no response ID")
			}
			if entry := item.input(); entry.Text != "" {
				entries = append(entries, entry)
			}
			if entry := item.output(); entry.Text != "" {
				entries = append(entries, entry)
			}
		}
		if page.Next == "" {
			return entries, nil
		}
		if seen[page.Next] {
			return nil, errors.New("Noeti repeated a transcript cursor")
		}
		seen[page.Next] = true
		query.Set("after", page.Next)
	}
}

// Reply sends an operator message. Retry with the same key and payload.
func (c *Client) Reply(ctx context.Context, chat storage.URN, handoffID, key, customerMessageID, text string) (Entry, error) {
	in := map[string]string{"handoffId": handoffID, "idempotencyKey": key, "customerMessageId": customerMessageID, "text": text}
	var out transcriptEntry
	if err := c.call(ctx, http.MethodPost, chat, "handoff/reply", nil, in, &out); err != nil {
		return Entry{}, err
	}
	if out.ID == "" || out.OutputAuthor != "human" {
		return Entry{}, errors.New("Noeti returned an invalid human reply")
	}
	return out.output(), nil
}

// Resume returns the active handoff to automation.
func (c *Client) Resume(ctx context.Context, chat storage.URN, handoffID string) error {
	return c.call(ctx, http.MethodPost, chat, "handoff/resume", nil, map[string]string{"handoffId": handoffID}, nil)
}

func (c *Client) call(ctx context.Context, method string, chat storage.URN, action string, query url.Values, input map[string]string, output any) error {
	if !chat.IsValid() || chat.Kind != "chat" {
		return ErrInvalid
	}
	path := c.base.JoinPath("api", url.PathEscape(chat.Tenant), "chat", url.PathEscape(chat.Namespace), url.PathEscape(chat.ID), action)
	path.RawQuery = query.Encode()
	var body io.Reader
	if input != nil {
		payload, err := json.Marshal(input)
		if err != nil {
			return fmt.Errorf("encode Noeti %s: %w", action, err)
		}
		body = bytes.NewReader(payload)
	}
	req, err := http.NewRequestWithContext(ctx, method, path.String(), body)
	if err != nil {
		return fmt.Errorf("prepare Noeti %s: %w", action, err)
	}
	req.Header.Set("Authorization", "Bearer "+c.key)
	req.Header.Set("Accept", "application/json")
	if input != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	response, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("call Noeti %s: %w", action, err)
	}
	defer response.Body.Close()
	switch response.StatusCode {
	case http.StatusOK, http.StatusAccepted:
		if output != nil {
			if err := json.NewDecoder(io.LimitReader(response.Body, 8<<20)).Decode(output); err != nil {
				return fmt.Errorf("decode Noeti %s: %w", action, err)
			}
			return nil
		}
	case http.StatusNoContent:
		if output == nil {
			return nil
		}
	case http.StatusUnauthorized, http.StatusForbidden, http.StatusNotFound:
		return ErrForbidden
	case http.StatusConflict:
		return ErrConflict
	case http.StatusBadRequest, http.StatusUnprocessableEntity:
		return ErrInvalid
	}
	return fmt.Errorf("Noeti %s returned HTTP %d", action, response.StatusCode)
}
