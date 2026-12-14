// Package noeti exposes an authenticated participant endpoint for Noeti chat.
package noeti

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
)

// Session identifies the authenticated customer and the thread selected by the host.
type Session struct {
	Subject string
	Thread  string
}

type Config struct {
	URL     string                               // HTTPS tenant API base, e.g. https://host/api/acme
	Key     string                               // Dedicated delegation key. Never expose to browsers.
	Agent   string                               // Published namespace/id
	Resolve func(*http.Request) (Session, error) // Authenticate and authorize every request.
}

var id = regexp.MustCompile(`^[A-Za-z0-9_-]{1,128}$`)

// NewChat mounts at the root of a stripped prefix, behind host authentication.
// Resolve must be safe for concurrent use. No session data is cached.
func NewChat(cfg Config) (http.Handler, error) {
	u, err := url.Parse(cfg.URL)
	ns, agent, ok := strings.Cut(cfg.Agent, "/")
	if err != nil || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || (u.Scheme != "https" && !(u.Scheme == "http" && (u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1"))) || !ok || !id.MatchString(ns) || !id.MatchString(agent) || cfg.Key == "" || cfg.Resolve == nil {
		return nil, errors.New("noeti: invalid chat configuration")
	}
	cfg.URL = strings.TrimRight(cfg.URL, "/") + "/ag-ui"
	client := &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	return http.NewCrossOriginProtection().Handler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "private, no-store")
		session, err := cfg.Resolve(r)
		if err != nil || !id.MatchString(session.Subject) || !id.MatchString(session.Thread) {
			http.Error(w, "chat access denied", 403)
			return
		}
		var body io.Reader
		var key string
		path := strings.TrimSuffix(r.URL.Path, "/")
		switch r.Method + " " + path {
		case "GET ":
			path = "/session?after=" + url.QueryEscape(r.URL.Query().Get("after"))
		case "GET /images":
			path += "?ref=" + url.QueryEscape(r.URL.Query().Get("ref"))
		case "POST /images":
			body = http.MaxBytesReader(w, r.Body, 16<<20)
		case "POST /stop":
			body = http.MaxBytesReader(w, r.Body, 4096)
		case "POST ":
			body, key, err = turn(http.MaxBytesReader(w, r.Body, 2<<20), cfg.Agent, session.Thread)
			if err != nil {
				http.Error(w, "invalid chat turn", 400)
				return
			}
		default:
			http.NotFound(w, r)
			return
		}
		req, err := http.NewRequestWithContext(r.Context(), r.Method, cfg.URL+path, body)
		if err != nil {
			http.Error(w, "invalid upstream", 502)
			return
		}
		req.Header.Set("Authorization", "Bearer "+cfg.Key)
		req.Header.Set("X-Noeti-External-Subject", session.Subject)
		req.Header.Set("X-Noeti-Thread", session.Thread)
		req.Header.Set("Content-Type", "application/json")
		if path == "/images" {
			req.Header.Set("Content-Type", r.Header.Get("Content-Type"))
		}
		if key != "" {
			req.Header.Set("Idempotency-Key", key)
			req.Header.Set("Accept", "text/event-stream")
		}
		res, err := client.Do(req)
		if err != nil {
			http.Error(w, "chat unavailable", 502)
			return
		}
		defer res.Body.Close()
		if res.StatusCode >= 300 && res.StatusCode < 400 {
			http.Error(w, "invalid chat redirect", 502)
			return
		}
		w.Header().Set("Content-Type", res.Header.Get("Content-Type"))
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.WriteHeader(res.StatusCode)
		if key != "" {
			_, _ = io.Copy(flushWriter{w}, res.Body)
			return
		}
		_, _ = io.Copy(w, res.Body)
	})), nil
}

type flushWriter struct{ http.ResponseWriter }

func (w flushWriter) Write(p []byte) (int, error) {
	n, err := w.ResponseWriter.Write(p)
	if err == nil {
		_ = http.NewResponseController(w.ResponseWriter).Flush()
	}
	return n, err
}

// Rebuild the routing envelope. Preserve exact numbers in message and action payloads.
func turn(body io.Reader, agent, thread string) (io.Reader, string, error) {
	var input struct {
		RunID     string          `json:"runId"`
		ThreadID  string          `json:"threadId"`
		Messages  json.RawMessage `json:"messages"`
		Forwarded struct {
			LLMux struct {
				Target string          `json:"target"`
				Parent string          `json:"previousResponseId,omitempty"`
				UI     json.RawMessage `json:"ui,omitempty"`
				Action json.RawMessage `json:"action,omitempty"`
			} `json:"llmux"`
		} `json:"forwardedProps"`
	}
	data, err := io.ReadAll(body)
	if err != nil || json.Unmarshal(data, &input) != nil || !id.MatchString(input.RunID) {
		return nil, "", errors.New("noeti: invalid request")
	}
	input.Forwarded.LLMux.Target = agent + "-latest"
	if !strings.HasPrefix(input.ThreadID, "urn:") {
		input.ThreadID = thread
	}
	data, err = json.Marshal(input)
	return bytes.NewReader(data), input.RunID, err
}
