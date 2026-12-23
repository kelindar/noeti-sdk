package handoff

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/kelindar/storage"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type transport func(*http.Request) (*http.Response, error)

func (f transport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestClient(t *testing.T) {
	chat, err := storage.MakeURN("example", "inbox", "chat", "d0000000000000000000")
	require.NoError(t, err)
	const path = "/api/example/chat/inbox/d0000000000000000000"
	remote := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		assert.Equal(t, "Bearer test-key", r.Header.Get("Authorization"))
		switch r.URL.Path {
		case path + "/transcript":
			assert.Equal(t, http.MethodGet, r.Method)
			assert.Equal(t, "handoff1", r.URL.Query().Get("handoffId"))
			switch r.URL.Query().Get("after") {
			case "":
				fmt.Fprint(w, `{"items":[{"id":"r1","createdAt":"2026-11-28T09:00:00Z","input":[{"content":[{"type":"text","text":"Help"}]}],"output":[{"content":[{"type":"text","text":"Connecting"}]}],"outputAuthor":"automation"}],"next":"r1"}`)
			case "r1":
				fmt.Fprint(w, `{"items":[{"id":"r2","createdAt":"2026-11-28T09:01:00Z","input":[{"content":[{"type":"text","text":"Still here"}]}]}]}`)
			default:
				t.Error("unexpected cursor")
			}
		case path + "/handoff/reply":
			assert.Equal(t, http.MethodPost, r.Method)
			var body map[string]string
			assert.NoError(t, json.NewDecoder(r.Body).Decode(&body))
			assert.Equal(t, map[string]string{"handoffId": "handoff1", "customerMessageId": "r2", "idempotencyKey": "key1", "text": "Hello"}, body)
			w.WriteHeader(http.StatusAccepted)
			fmt.Fprint(w, `{"id":"r3","createdAt":"2026-11-28T09:02:00Z","output":[{"content":[{"type":"text","text":"Hello"}]}],"outputAuthor":"human","delivery":"pending"}`)
		case path + "/handoff/resume":
			var body map[string]string
			assert.NoError(t, json.NewDecoder(r.Body).Decode(&body))
			if body["handoffId"] == "handoff1" {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			w.WriteHeader(http.StatusConflict)
		default:
			t.Errorf("unexpected path %s", r.URL.Path)
			w.WriteHeader(http.StatusNotFound)
		}
	})
	client, err := New("https://noeti.example", "test-key")
	require.NoError(t, err)
	client.http.Transport = transport(func(r *http.Request) (*http.Response, error) {
		recorder := httptest.NewRecorder()
		remote.ServeHTTP(recorder, r)
		return recorder.Result(), nil
	})
	items, err := client.Transcript(t.Context(), chat, "handoff1")
	require.NoError(t, err)
	require.Len(t, items, 3)
	assert.Equal(t, "r1/input", items[0].ID)
	assert.Equal(t, "r1/output", items[1].ID)
	assert.Equal(t, "assistant", items[1].Sender)
	assert.Equal(t, "r2", items[2].ResponseID)
	reply, err := client.Reply(t.Context(), chat, "handoff1", "key1", items[2].ResponseID, "Hello")
	require.NoError(t, err)
	assert.Equal(t, "operator", reply.Sender)
	assert.Equal(t, "pending", reply.Delivery)
	assert.Equal(t, "r3/output", reply.ID)
	assert.NoError(t, client.Resume(t.Context(), chat, "handoff1"))
	assert.ErrorIs(t, client.Resume(t.Context(), chat, "old"), ErrConflict)
}
