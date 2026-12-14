// Run with NOETI_URL=https://host/api/acme, NOETI_AGENT=namespace/id,
// NOETI_CHAT_KEY and an independent DEMO_PASSWORD. Local demonstration only.
package main

import (
	"crypto/subtle"
	"log"
	"net/http"
	"os"
	"time"

	noeti "github.com/kelindar/noeti-sdk/go"
)

func main() {
	password := os.Getenv("DEMO_PASSWORD")
	if password == "" {
		log.Fatal("Set DEMO_PASSWORD")
	}
	h, err := noeti.NewChat(noeti.Config{
		URL: os.Getenv("NOETI_URL"), Agent: os.Getenv("NOETI_AGENT"), Key: os.Getenv("NOETI_CHAT_KEY"),
		Resolve: func(r *http.Request) (noeti.Session, error) {
			return noeti.Session{Subject: "demo", Thread: "support"}, nil
		},
	})
	if err != nil {
		log.Fatal(err)
	}
	mux := http.NewServeMux()
	mux.Handle("/api/chat", http.StripPrefix("/api/chat", h))
	mux.Handle("/api/chat/", http.StripPrefix("/api/chat", h))
	mux.HandleFunc("GET /web.js", func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, "../dist/web.js") })
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write([]byte(`<!doctype html><meta name="viewport" content="width=device-width"><title>Noeti Chat</title><script type="module" src="/web.js"></script><noeti-chat endpoint="/api/chat"></noeti-chat>`))
	})
	server := http.Server{Addr: "127.0.0.1:8089", ReadHeaderTimeout: 5 * time.Second, Handler: protect(password, mux)}
	log.Fatal(server.ListenAndServe())
}

func protect(password string, mux http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name, provided, ok := r.BasicAuth()
		if !ok || name != "demo" || subtle.ConstantTimeCompare([]byte(password), []byte(provided)) != 1 {
			w.Header().Set("WWW-Authenticate", `Basic realm="local demo"`)
			http.Error(w, "login required", 401)
			return
		}
		mux.ServeHTTP(w, r)
	})
}
