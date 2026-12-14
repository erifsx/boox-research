Install **FolioInk.apk** over the previous version. The PDFN CLI is unchanged.

Use **Settings → Sync → S3-compatible storage** to connect with a custom HTTPS endpoint. Choose path or bucket subdomain addressing. The service must support Signature V4. Leave the endpoint empty for Amazon S3. Existing path settings remain the default.

[Configuration examples for MinIO, R2 and Spaces](https://github.com/erifsx/boox-research/blob/v0.17/README.md#s3-compatible-storage) · [Settings screenshot](https://github.com/erifsx/boox-research/blob/v0.17/docs/S3.png)

Both modes passed local TLS listing and download tests with Moto and independent signature checks. Live provider accounts and physical Boox hardware remain unverified. Sync imports on demand and leaves local notes on the tablet.
