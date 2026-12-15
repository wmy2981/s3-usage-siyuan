# S3 Bucket Usage

[简体中文](README.zh-CN.md)

View bucket usage of S3-compatible object storage inside SiYuan: storage size, object count, traffic and request counts, with per-storage-class details.

![Preview](https://gcore.jsdelivr.net/gh/wmy2981/s3-usage-siyuan@main/assets/preview.png)

## Features

- One dialog for all configured accounts; switch between usage and data-source management without stacking windows.
- Eight providers with their official bucket-usage interfaces:

  | Provider | Interface | Storage | Objects | Traffic | Requests |
  | --- | --- | --- | --- | --- | --- |
  | Alibaba Cloud OSS | `GetBucketStat` + CloudMonitor `DescribeMetricList` | ✅ | ✅ | ✅ (24 h) | ✅ (24 h) |
  | Tencent Cloud COS | Cloud Monitor `GetMonitorData` (`QCE/COS`) | ✅ | ✅ | ✅ (24 h) | ✅ (24 h) |
  | Huawei Cloud OBS | `GetBucketStorageInfo` + CES `ShowMetricData` | ✅ | ✅ | ✅ (24 h, needs project ID) | ✅ (24 h, needs project ID) |
  | Volcano Engine TOS | `GetBucketStat` + CloudMonitor `GetMetricData` | ✅ | ✅ | ✅ (24 h, integrated) | ✅ (24 h, integrated) |
  | Qiniu Kodo | `/v6/space`, `/v6/count` + `/v6/blob_io`, `/v6/rs_put` | ✅ | ✅ | ✅ (24 h, outbound only) | ✅ (24 h, GET + PUT) |
  | MinIO / S3-compatible | Admin API `datausageinfo` + Prometheus bucket metrics | ✅ | ✅ | ✅ (since start) | ✅ (since start) |
  | Cloudflare R2 | GraphQL Analytics (`r2*AdaptiveGroups`) | ✅ | ✅ | ✅ (24 h) | ✅ (24 h) |
  | AWS S3 | CloudWatch `GetMetricStatistics` | ✅ | ✅ | ✅ (24 h, request metrics required) | ✅ (24 h, request metrics required) |

- Generic and per-storage-class numbers; unavailable metrics are shown as `—` instead of `0`.
- The data source page exposes the query timeout, the connection check timeout (5 seconds by default) and the auto-refresh interval.
- Saved manual credentials can be cleared explicitly while keeping the data source configuration.
- Multiple buckets per account, one card per bucket.
- Every error message in the UI (including provider query failures) is shown in one unified red; ordinary notes such as “data delayed” stay grey.
- The **Test connection** button at the top right of the data sources page queries every bucket of every data source and lists the outcome per source, naming the failing buckets in red.
- Credentials encrypted with the SiYuan **data repo key** before being written to the plugin directory; the ciphertext follows workspace sync, so another device with the same repo key can decrypt it.
- One S3 sync configuration can be imported from SiYuan as a standalone data source: the plugin stores only the name you give it and the provider you pick, while bucket, region and credentials are read live from the SiYuan settings on every query. The provider is auto-detected from the endpoint by default and can be set by hand when the guess is wrong. Importing is allowed once; afterwards the entry can only be renamed, re-pointed at another provider, or removed.
- Bilingual UI (English / Simplified Chinese), desktop and mobile.
- On mobile (app and mobile browser) the whole dialog is a SiYuan bottom drawer shared by every page. It is opened through the native SiYuan sheet API (SiYuan 3.9.0 or later): about half of the screen by default, drag the handle up to expand, dismissed by dragging down. On older SiYuan versions the plugin falls back to its own drawer styled like the native one: 70% of the viewport by default, resizable by the handle.
- Delete confirmations follow the same rule: a native bottom sheet on SiYuan 3.9.0 or later, a regular confirm dialog otherwise.

## Requirements

- SiYuan 3.1.20 or later.
- Administrator role: queries go through the kernel’s `/api/network/forwardProxy`, which is not available to publish-service visitors.
- Network access from the SiYuan kernel to the provider endpoints.

## Setup

1. Enable the plugin and click its button in the top bar, or run the command **View S3 bucket usage**.
2. Click the gear icon in the top right to open **Data sources**, then click **+** to add one.
3. Choose a provider, fill in the endpoint / region / bucket names, and enter the credentials.
   - Multiple buckets: one per line, or comma-separated.
   - For Tencent COS the bucket name normally ends with `-APPID`; the APPID is parsed automatically, or you can fill in **Account ID**.
   - For Cloudflare R2, **Account ID** is required and the API token goes into **Access Key**; the token needs **Account → Account Analytics → Read**.
   - For Huawei Cloud OBS, fill in the **project ID** (console: My Credentials → API Credentials → Projects); without it only storage and object counts are shown. CES read access is required.
   - Volcano Engine TOS needs CloudMonitor read access; AWS S3 needs CloudWatch request metrics enabled on the bucket.
   - Alibaba Cloud OSS traffic and requests go through CloudMonitor, so the key needs `cms:QueryMetricList` (`AliyunCloudMonitorReadOnlyAccess` is enough).
   - MinIO traffic and requests come from the Prometheus metrics endpoint and need `admin:Prometheus` (or a public metrics endpoint).
4. Save. The first query starts immediately. **Test connection** at the top right of the data sources page checks all buckets of every data source without opening the dashboard; the button in the editor checks every bucket typed into the form.
5. To reuse the S3 configuration already saved in SiYuan, click the download icon (**Import SiYuan S3 sync configuration**) at the top right of the **Data sources** page. The button disappears after importing: the entry follows the current SiYuan sync configuration and can be renamed or removed (then re-imported).
   - **Provider** defaults to **Auto-detect (from endpoint)**: Alibaba Cloud, Tencent Cloud, Huawei Cloud, Volcano Engine, Qiniu, Cloudflare R2 and AWS S3 domains are recognized, anything else falls back to MinIO / self-hosted. Pick one by hand if the guess is wrong; the choice is saved and the entry is queried again with the new provider right away.

### Credential encryption

Manual credentials are encrypted with AES-256-GCM. The encryption key is derived with HKDF-SHA256 from the SiYuan data repo key (`window.siyuan.config.repo.key`). Only the ciphertext is stored in `data/storage/petal/s3-usage-siyuan/`; the plaintext exists in memory only.

- If no data repo key has been initialized, manual credentials cannot be saved. Initialize or import one in **Settings → Data repo key**, or use the data source imported from the SiYuan S3 sync configuration.
- If the repo key is reset or replaced, old ciphertext cannot be decrypted. Re-enter the credentials; the plugin will not silently fall back to plaintext.
- On an insecure origin (for example `http://192.168.x.x:6806`), WebCrypto is unavailable, so manual credentials cannot be saved or decrypted there. Use the desktop client or `http://127.0.0.1:6806`.

## What it does not do

- **No billing or cost data.** Only usage endpoints are queried. The provider’s billing statement remains authoritative.
- **No real-time guarantee.** Every provider’s usage data is delayed or snapshot-based:
  - OSS / TOS: delay may exceed one hour.
  - COS: about two hours.
  - OBS: background statistics, may be delayed.
  - Qiniu: about five minutes.
  - MinIO: the last completed scanner snapshot.
  - R2: Analytics covers at most 31 days; request/traffic values are the last 24 hours.
  - AWS S3: CloudWatch publishes bucket size once per day.
- **No bucket auto-discovery.** Enter bucket names manually; this avoids requiring `ListAllMyBuckets` on every key.
- **Traffic and requests are monitoring figures, not billing figures.** Except for MinIO they cover the last 24 hours:
  - OSS / COS / AWS: data points are summed.
  - TOS: bandwidth and QPS are rates and are integrated over the window, so numbers may differ from the console.
  - OBS: traffic is already a per-period total; requests are integrated from the per-second rate.
  - Qiniu: requests are GET + PUT counts; there is no inbound traffic metric.
  - MinIO: metrics are cumulative since the server started, not a 24-hour window.
  - If the monitoring call fails (for example due to missing permissions), the card keeps storage and object counts and shows the reason in the notes.

## Bazaar Stats Graph

![Bazaar stats graph](https://siyuan-bazaar-stats-graph.sr1.cc.cd/api/chart/wmy2981/s3-usage-siyuan?metrics=downloads,rating,ratings&range=all&area=true&lang=en)

## Build

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run build
pnpm run verify:package
```

`pnpm run build` writes `dist/` and `package.zip`. The zip contains `plugin.json`, `index.js`, `index.css`, `icon.png`, `preview.png`, both READMEs, `LICENSE` and `i18n/`.

To regenerate images after editing `assets/icon.svg` or `assets/preview.html`:

```bash
pnpm run render:icon
pnpm run render:preview   # needs: pnpm exec playwright install chromium
```

## License

[MIT](LICENSE)
