package noeti

import (
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestChatProxy(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		assert.Equal(t, "Bearer private", r.Header.Get("Authorization"))
		assert.Equal(t, "alice", r.Header.Get("X-Noeti-External-Subject"))
		assert.Empty(t, r.Header.Get("Cookie"))
		assert.Empty(t, r.Header.Get("X-Forwarded-User"))
		assert.Equal(t, "support", r.Header.Get("X-Noeti-Thread"))
		switch r.URL.Path {
		case "/api/acme/ag-ui":
			b, err := io.ReadAll(r.Body)
			assert.NoError(t, err)
			assert.Contains(t, string(b), `"target":"app/agent-latest"`)
			assert.Contains(t, string(b), `"threadId":"support"`)
			assert.NotContains(t, string(b), "attack")
			assert.Equal(t, "r1", r.Header.Get("Idempotency-Key"))
			w.Header().Set("Content-Type", "text/event-stream")
			_, _ = io.WriteString(w, "data: done\n\n")
		case "/api/acme/ag-ui/session":
			assert.Equal(t, "after=abc", r.URL.RawQuery)
			http.Redirect(w, r, "/attacker", 302)
		default:
			t.Errorf("unexpected path %s", r.URL.Path)
		}
	}))
	defer upstream.Close()
	cfg := Config{URL: upstream.URL + "/api/acme", Key: "private", Agent: "app/agent", Resolve: func(r *http.Request) (Session, error) {
		if r.Header.Get("Cookie") == "" {
			return Session{}, errors.New("missing")
		}
		return Session{"alice", "support"}, nil
	}}
	handler, err := NewChat(cfg)
	require.NoError(t, err)
	for _, tc := range []struct {
		method, path, body string
		want               int
	}{
		{"POST", "/", `{"runId":"r1","messages":[],"forwardedProps":{"llmux":{"target":"attack","metadata":"attack"}}}`, 200},
		{"GET", "/?after=abc&handoffId=attack", "", 502},
		{"GET", "/admin", "", 404}, {"POST", "/", "{}", 400},
	} {
		req := httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.body))
		req.Header.Set("Cookie", "session=valid")
		req.Header.Set("X-Noeti-External-Subject", "attack")
		req.Header.Set("X-Forwarded-User", "attack")
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		assert.Equal(t, tc.want, rec.Code)
		if tc.want == 200 {
			assert.True(t, rec.Flushed)
		}
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
	assert.Equal(t, 403, rec.Code)
}
