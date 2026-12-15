package main

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestProtect(t *testing.T) {
	h := protect("secret", http.NotFoundHandler())
	for _, tc := range []struct {
		password string
		status   int
	}{{"wrong", 401}, {"secret", 404}} {
		r := httptest.NewRequest("GET", "/api/chat", nil)
		r.SetBasicAuth("demo", tc.password)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		require.Equal(t, tc.status, w.Code)
	}
}
