# Noeti catalog exports

Noeti owns these schemas and conformance cases. Its **UI catalog** workflow attaches this directory and the source commit to each export. Only versioned schemas and synthetic examples belong in this directory.

With both checkouts side by side, run the exporter from Noeti.

```sh
python .github/scripts/export-ui-catalog.py ../noeti-sdk/catalog
python .github/scripts/export-ui-catalog.py ../noeti-sdk/catalog --check
```

The SDK test suite runs the same conformance file as Noeti and verifies the export checksums.

Use `https://noeti.dev/catalog/chat/v1` for all Widgets. The SDK package version and A2UI envelope version are independent of the catalog ID. Recreate development data using experimental catalog IDs.
