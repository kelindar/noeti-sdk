# Noeti catalog exports

Noeti owns these schemas and conformance cases. Its **UI catalog** workflow attaches this directory and the source commit to each export. Only versioned schemas and synthetic examples belong in this directory.

With both checkouts side by side, run the exporter from Noeti.

```sh
python .github/scripts/export-ui-catalog.py ../noeti-sdk/catalog
python .github/scripts/export-ui-catalog.py ../noeti-sdk/catalog --check
```

The SDK test suite runs the same conformance file as Noeti and verifies the export checksums.

A v4 client supports saved v2, v3 and v4 Widgets. Noeti's current AG-UI transport streams items with the requested catalog ID. The client refreshes the authoritative transcript after completion or replay to load earlier pinned items. Each saved item retains its catalog and action source.
