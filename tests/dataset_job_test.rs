use crawlingo::dataset::{DatasetJob, JobConfig, JobField};
use crawlingo::engine::fetcher::{
    BoxFuture, FetchRequest, MockTransport, NormalizedResponse, ResponseTimings, Transport,
};
use crawlingo::engine::session::Session;
use crawlingo::error::Result;
use std::collections::HashMap;
use std::io::{BufRead, BufReader};
use std::sync::Arc;

fn config(dir: &std::path::Path, urls: &str) -> JobConfig {
    let file = dir.join("urls.txt");
    std::fs::write(&file, urls).unwrap();
    JobConfig {
        urls_file: file,
        output_dir: dir.join("job"),
        fields: vec![JobField {
            name: "title".into(),
            selector: "h1".into(),
            required: true,
            ..Default::default()
        }],
        respect_robots: false,
        checkpoint_pages: 2,
        concurrency: 2,
        ..Default::default()
    }
}
fn records(cfg: &JobConfig, shards: u64) -> Vec<serde_json::Value> {
    (0..shards)
        .flat_map(|i| {
            BufReader::new(
                std::fs::File::open(cfg.output_dir.join(format!("part-{i:08}.jsonl"))).unwrap(),
            )
            .lines()
            .map(|l| serde_json::from_str(&l.unwrap()).unwrap())
            .collect::<Vec<_>>()
        })
        .collect()
}

#[test]
fn job_rejects_blank_selectors_names_and_attributes() {
    let dir = tempfile::tempdir().unwrap();
    let cfg = config(dir.path(), "https://fixture.test/");
    for case in ["row", "selector", "name", "attribute"] {
        let mut bad = cfg.clone();
        match case {
            "row" => bad.row_selector = Some(" ".into()),
            "selector" => bad.fields[0].selector = "\t".into(),
            "name" => bad.fields[0].name = " ".into(),
            _ => bad.fields[0].extract_type = "attr: ".into(),
        }
        assert!(
            DatasetJob::new(bad, Arc::new(Session::new())).is_err(),
            "{case}"
        );
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn missing_input_does_not_create_output_and_bom_preserves_resume_offsets() {
    let dir = tempfile::tempdir().unwrap();
    let mut cfg = config(dir.path(), "");
    cfg.urls_file = dir.path().join("input-list.txt");
    cfg.checkpoint_pages = 1;
    let session = Arc::new(Session::new());
    let url = "https://fixture.test/product";
    session.set_transport(Arc::new(
        MockTransport::new().with_html(url, "<h1>EUR 12,50</h1>"),
    ));
    cfg.fields[0].extract_type = "price".into();
    cfg.fields[0].data_type = "float".into();
    let job = DatasetJob::new(cfg.clone(), session).unwrap();
    let err = job.run().await.unwrap_err().to_string();
    assert!(err.contains("input-list.txt"));
    assert!(!cfg.output_dir.exists());
    std::fs::write(&cfg.urls_file, format!("\u{feff}{url}\r\n{url}\r\n")).unwrap();
    for _ in 0..2 {
        let report = job.run().await.unwrap();
        assert_eq!(
            (
                report.pages_failed,
                report.duplicate_urls,
                report.records_written
            ),
            (0, 1, 1)
        );
        assert_eq!(records(&cfg, report.shards)[0]["title"], "12.5");
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn missing_identity_is_rejected_before_dedup_and_valid_rows_resume() {
    let dir = tempfile::tempdir().unwrap();
    let mut cfg = config(
        dir.path(),
        "https://fixture.test/a\nhttps://fixture.test/b\n",
    );
    cfg.checkpoint_pages = 1;
    cfg.row_selector = Some("article".into());
    cfg.fields.push(JobField {
        name: "sku".into(),
        selector: "i".into(),
        ..Default::default()
    });
    cfg.dedup_fields = vec!["sku".into()];
    let session = Arc::new(Session::new());
    session.set_transport(Arc::new(
        MockTransport::new()
            .with_html(
                "https://fixture.test/a",
                "<article><h1>A</h1></article><article><h1>B</h1><i>7</i></article>",
            )
            .with_html(
                "https://fixture.test/b",
                "<article><h1>C</h1><i> </i></article><article><h1>D</h1><i>7</i></article>",
            ),
    ));
    for _ in 0..2 {
        let report = DatasetJob::new(cfg.clone(), session.clone())
            .unwrap()
            .run()
            .await
            .unwrap();
        assert_eq!(
            (
                report.records_written,
                report.records_rejected,
                report.duplicate_records
            ),
            (1, 2, 1)
        );
        assert_eq!(records(&cfg, report.shards)[0]["title"], "B");
        for index in 0..2 {
            let path = cfg.output_dir.join(format!("part-{index:08}.errors.jsonl"));
            assert!(std::fs::read_to_string(path)
                .unwrap()
                .contains("missing deduplication key 'sku'"));
        }
    }
    cfg.deduplicate = false;
    cfg.output_dir = dir.path().join("all");
    let report = DatasetJob::new(cfg, session).unwrap().run().await.unwrap();
    assert_eq!((report.records_written, report.records_rejected), (4, 0));
}

#[tokio::test(flavor = "multi_thread")]
async fn nested_rows_keep_their_own_fields_and_unicode_whitespace() {
    let dir = tempfile::tempdir().unwrap();
    let url = "https://fixture.test/nested";
    let mut cfg = config(dir.path(), url);
    cfg.row_selector = Some("article".into());
    let html = "<article><h1>outer title</h1><article><h1>inner\u{2003}title</h1></article><h1>again</h1></article>";
    let session = Arc::new(Session::new());
    session.set_transport(Arc::new(MockTransport::new().with_html(url, html)));
    let report = DatasetJob::new(cfg.clone(), session)
        .unwrap()
        .run()
        .await
        .unwrap();
    let rows = records(&cfg, report.shards);
    assert_eq!(rows.len(), 2);
    assert_eq!(rows[0]["title"], "outer title again");
    assert_eq!(rows[1]["title"], "inner title");
}

#[tokio::test(flavor = "multi_thread")]
async fn manifest_matches_committed_shards_and_detects_corruption() {
    use sha2::{Digest, Sha256};
    let dir = tempfile::tempdir().unwrap();
    let cfg = config(dir.path(), "https://fixture.test/a\n");
    let session = Arc::new(Session::new());
    session.set_transport(Arc::new(
        MockTransport::new().with_html("https://fixture.test/a", "<h1>Research</h1>"),
    ));
    let job = DatasetJob::new(cfg.clone(), session).unwrap();
    job.run().await.unwrap();
    let manifest: Vec<serde_json::Value> =
        std::fs::read_to_string(cfg.output_dir.join("manifest.jsonl"))
            .unwrap()
            .lines()
            .map(|line| serde_json::from_str(line).unwrap())
            .collect();
    assert_eq!(manifest[0]["storage_version"], 2);
    assert_eq!(manifest.len(), 3);
    for entry in &manifest[1..] {
        let bytes = std::fs::read(cfg.output_dir.join(entry["name"].as_str().unwrap())).unwrap();
        assert_eq!(entry["bytes"], bytes.len());
        assert_eq!(entry["sha256"], format!("{:x}", Sha256::digest(&bytes)));
    }
    // A finished job still validates its existing output before reporting success.
    std::fs::write(cfg.output_dir.join("part-00000000.jsonl"), b"damaged").unwrap();
    assert!(job.run().await.unwrap_err().to_string().contains("corrupt"));
}

#[tokio::test(flavor = "multi_thread")]
async fn robots_uses_configured_agent_and_query_string() {
    let dir = tempfile::tempdir().unwrap();
    let mut cfg = config(
        dir.path(),
        "https://fixture.test/a?private=1\nhttps://fixture.test/b\n",
    );
    cfg.respect_robots = true;
    let mock = Arc::new(
        MockTransport::new()
            .with_html(
                "https://fixture.test/robots.txt",
                "User-agent: DatasetTest\nDisallow: /*?private=1$\nUser-agent: *\nDisallow: /",
            )
            .with_html("https://fixture.test/a?private=1", "<h1>Private</h1>")
            .with_html("https://fixture.test/b", "<h1>Public</h1>"),
    );
    let session = Arc::new(Session::new());
    session
        .headers
        .write()
        .unwrap()
        .insert("User-Agent".into(), "DatasetTest".into());
    session.set_transport(mock);
    let report = DatasetJob::new(cfg.clone(), session)
        .unwrap()
        .run()
        .await
        .unwrap();
    assert_eq!(report.pages_failed, 1);
    assert_eq!(report.pages_fetched, 1);
    assert_eq!(records(&cfg, report.shards)[0]["title"], "Public");
}

#[tokio::test(flavor = "multi_thread")]
async fn csv_preserves_declared_column_order_and_escaping() {
    let dir = tempfile::tempdir().unwrap();
    let mut cfg = config(dir.path(), "https://fixture.test/a\n");
    cfg.format = "csv".into();
    cfg.fields.push(JobField {
        name: "id".into(),
        selector: "h1".into(),
        extract_type: "attr:data-id".into(),
        ..Default::default()
    });
    let session = Arc::new(Session::new());
    session.set_transport(Arc::new(MockTransport::new().with_html(
        "https://fixture.test/a",
        "<h1 data-id='42'>café, title</h1>",
    )));
    let report = DatasetJob::new(cfg.clone(), session)
        .unwrap()
        .run()
        .await
        .unwrap();
    assert_eq!(report.records_written, 1);
    let mut csv = csv::Reader::from_path(cfg.output_dir.join("part-00000000.csv")).unwrap();
    assert_eq!(
        csv.headers().unwrap().iter().collect::<Vec<_>>(),
        vec!["title", "id", "_source_url", "_row"]
    );
    let row = csv.records().next().unwrap().unwrap();
    assert_eq!(&row[0], "café, title");
    assert_eq!(&row[1], "42");
}

#[tokio::test(flavor = "multi_thread")]
async fn rows_remain_aligned_and_rejections_are_reported() {
    let dir = tempfile::tempdir().unwrap();
    let mut cfg = config(
        dir.path(),
        "https://fixture.test/a\nhttps://fixture.test/b\nhttps://fixture.test/a\n",
    );
    cfg.row_selector = Some("article".into());
    cfg.fields.push(JobField {
        name: "price".into(),
        selector: ".price".into(),
        data_type: "integer".into(),
        default: Some("0".into()),
        ..Default::default()
    });
    cfg.fields.push(JobField {
        name: "id".into(),
        selector: "article".into(),
        extract_type: "attr:data-id".into(),
        ..Default::default()
    });
    let mock = MockTransport::new().with_html("https://fixture.test/a", "<article data-id='1'><h1> A  title </h1></article><article data-id='2'><h1>B</h1><b class='price'>9</b></article><article><b class='price'>bad</b></article>").with_html("https://fixture.test/b", "<article data-id='2'><h1>B</h1><b class='price'>9</b></article>");
    let session = Arc::new(Session::new());
    session.set_transport(Arc::new(mock));
    let report = DatasetJob::new(cfg.clone(), session)
        .unwrap()
        .run()
        .await
        .unwrap();
    assert_eq!(report.pages_fetched, 2);
    assert_eq!(report.records_written, 2);
    assert_eq!(report.records_rejected, 1);
    assert_eq!(report.duplicate_urls, 1);
    assert_eq!(report.duplicate_records, 1);
    let rows = records(&cfg, report.shards);
    assert_eq!(rows[0]["price"], "0");
    assert_eq!(rows[1]["price"], "9");
    assert_eq!(rows[0]["title"], "A title");
    assert_eq!(rows[0]["id"], "1");
    assert!(report.complete);
}

#[tokio::test(flavor = "multi_thread")]
async fn resume_is_idempotent_and_changed_input_is_rejected() {
    let dir = tempfile::tempdir().unwrap();
    let cfg = config(
        dir.path(),
        "https://fixture.test/a\nhttps://fixture.test/b\n",
    );
    let mock = Arc::new(
        MockTransport::new()
            .with_html("https://fixture.test/a", "<h1>A</h1>")
            .with_html("https://fixture.test/b", "<h1>B</h1>"),
    );
    let session = Arc::new(Session::new());
    session.set_transport(mock.clone());
    let job = DatasetJob::new(cfg.clone(), session).unwrap();
    let first = job.run().await.unwrap();
    let second = job.run().await.unwrap();
    assert_eq!(first.records_written, second.records_written);
    assert_eq!(mock.call_count(), 2);
    std::fs::write(&cfg.urls_file, "https://fixture.test/c\n").unwrap();
    assert!(job.run().await.is_err());
}

#[tokio::test(flavor = "multi_thread")]
async fn errors_are_not_exported_as_valid_rows_and_csv_keys_are_stable() {
    let dir = tempfile::tempdir().unwrap();
    let mut cfg = config(
        dir.path(),
        "https://fixture.test/a\nnot-a-url\nhttps://fixture.test/empty\n",
    );
    cfg.format = "csv".into();
    let session = Arc::new(Session::new());
    session.set_transport(Arc::new(
        MockTransport::new()
            .with_html("https://fixture.test/a", "<h1>Text, with comma</h1>")
            .with_html("https://fixture.test/empty", "<div></div>"),
    ));
    let report = DatasetJob::new(cfg.clone(), session)
        .unwrap()
        .run()
        .await
        .unwrap();
    assert_eq!(report.records_written, 1);
    assert_eq!(report.pages_failed, 1);
    assert_eq!(report.records_rejected, 1);
    let mut csv = csv::Reader::from_path(cfg.output_dir.join("part-00000000.csv")).unwrap();
    assert_eq!(csv.headers().unwrap().get(0), Some("title"));
    assert_eq!(
        csv.records().next().unwrap().unwrap().get(0),
        Some("Text, with comma")
    );
}

struct Delayed;
impl Transport for Delayed {
    fn fetch<'a>(&'a self, request: &'a FetchRequest) -> BoxFuture<'a, Result<NormalizedResponse>> {
        Box::pin(async move {
            if request.url.ends_with("/slow") {
                tokio::time::sleep(std::time::Duration::from_secs(30)).await;
            }
            Ok(NormalizedResponse {
                url: request.url.clone(),
                status: 200,
                headers: HashMap::new(),
                cookies: HashMap::new(),
                body: format!("<h1>{}</h1>", request.url).into(),
                content_type: "text/html".into(),
                encoding: "utf-8".into(),
                timings: ResponseTimings::default(),
            })
        })
    }
}
#[tokio::test(flavor = "multi_thread")]
async fn cancelled_batch_replays_without_losing_committed_rows() {
    let dir = tempfile::tempdir().unwrap();
    let mut cfg = config(
        dir.path(),
        "https://fixture.test/fast\nhttps://fixture.test/slow\n",
    );
    cfg.checkpoint_pages = 1;
    let session = Arc::new(Session::new());
    session.set_transport(Arc::new(Delayed));
    let job = DatasetJob::new(cfg.clone(), session).unwrap();
    let cancel = job.cancellation.clone();
    tokio::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(300)).await;
        cancel.cancel();
    });
    let report = job.run().await.unwrap();
    assert!(report.cancelled);
    assert!(!report.complete);
    let session = Arc::new(Session::new());
    session.set_transport(Arc::new(
        MockTransport::new()
            .with_html(
                "https://fixture.test/fast",
                "<h1>https://fixture.test/fast</h1>",
            )
            .with_html("https://fixture.test/slow", "<h1>Slow</h1>"),
    ));
    let resumed = DatasetJob::new(cfg.clone(), session)
        .unwrap()
        .run()
        .await
        .unwrap();
    assert_eq!(resumed.records_written, 2);
    assert_eq!(records(&cfg, resumed.shards).len(), 2);
}

#[tokio::test]
async fn parquet_writer_handles_more_than_channel_capacity() {
    use crawlingo::dataset::stream::DatasetStream;
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("many.parquet");
    let stream = DatasetStream::with_capacity(4);
    let producer = stream.handle();
    tokio::spawn(async move {
        for i in 0..501 {
            producer
                .send(Ok(HashMap::from([("id".into(), i.to_string())])))
                .await
                .unwrap();
        }
    });
    let count = tokio::time::timeout(
        std::time::Duration::from_secs(10),
        stream.write_parquet(path.to_str().unwrap()),
    )
    .await
    .unwrap()
    .unwrap();
    assert_eq!(count, 501);
    use parquet::file::reader::FileReader;
    let reader =
        parquet::file::reader::SerializedFileReader::new(std::fs::File::open(path).unwrap())
            .unwrap();
    assert_eq!(reader.metadata().file_metadata().num_rows(), 501);
}

#[tokio::test]
async fn stream_producer_observes_backpressure_and_receiver_drop() {
    let mut stream = crawlingo::dataset::stream::DatasetStream::with_capacity(1);
    let handle = stream.handle();
    handle.send(Ok(HashMap::new())).await.unwrap();
    assert!(tokio::time::timeout(
        std::time::Duration::from_millis(20),
        handle.send(Ok(HashMap::new()))
    )
    .await
    .is_err());
    stream.recv().await.unwrap().unwrap();
    drop(stream);
    assert!(handle.send(Ok(HashMap::new())).await.is_err());
}

#[tokio::test(flavor = "multi_thread")]
async fn browser_fallback_is_bounded_and_does_not_retry_rate_limits() {
    use crawlingo::engine::fetcher::FetcherTier;
    use std::sync::atomic::{AtomicUsize, Ordering};
    struct RenderingTransport {
        calls: AtomicUsize,
        active: AtomicUsize,
        peak: AtomicUsize,
    }
    impl Transport for RenderingTransport {
        fn fetch<'a>(
            &'a self,
            request: &'a FetchRequest,
        ) -> BoxFuture<'a, Result<NormalizedResponse>> {
            Box::pin(async move {
                let rendered = request.tier == FetcherTier::Browser;
                if rendered {
                    self.calls.fetch_add(1, Ordering::SeqCst);
                    let active = self.active.fetch_add(1, Ordering::SeqCst) + 1;
                    self.peak.fetch_max(active, Ordering::SeqCst);
                    tokio::time::sleep(std::time::Duration::from_millis(20)).await;
                    self.active.fetch_sub(1, Ordering::SeqCst);
                }
                let status = if request.url.ends_with("/limited") {
                    429
                } else if !rendered && request.url.ends_with("/blocked") {
                    403
                } else {
                    200
                };
                let body = if rendered && !request.url.ends_with("/missing") {
                    format!("<article><h1>{}</h1></article>", request.url)
                } else {
                    "<div>shell</div>".into()
                };
                Ok(NormalizedResponse {
                    url: request.url.clone(),
                    status,
                    body: body.into(),
                    headers: Default::default(),
                    cookies: Default::default(),
                    content_type: "text/html".into(),
                    encoding: "utf-8".into(),
                    timings: Default::default(),
                })
            })
        }
    }
    let dir = tempfile::tempdir().unwrap();
    let mut cfg = config(dir.path(), "https://fixture.test/shell\nhttps://fixture.test/blocked\nhttps://fixture.test/missing\nhttps://fixture.test/limited\n");
    cfg.row_selector = Some("article".into());
    cfg.browser_fallback = true;
    cfg.browser_concurrency = 1;
    cfg.concurrency = 4;
    cfg.checkpoint_pages = 4;
    let transport = Arc::new(RenderingTransport {
        calls: AtomicUsize::new(0),
        active: AtomicUsize::new(0),
        peak: AtomicUsize::new(0),
    });
    let session = Arc::new(Session::new());
    *session.retries.write().unwrap() = Some(0);
    session.set_transport(transport.clone());
    let report = DatasetJob::new(cfg.clone(), session)
        .unwrap()
        .run()
        .await
        .unwrap();
    assert_eq!(report.records_written, 2);
    assert_eq!(report.pages_failed, 2);
    assert_eq!(transport.calls.load(Ordering::SeqCst), 3);
    assert_eq!(transport.peak.load(Ordering::SeqCst), 1);
    assert_eq!(records(&cfg, report.shards).len(), 2);
}

#[test]
fn default_browser_settings_preserve_legacy_checkpoint_configuration() {
    let value = serde_json::to_value(JobConfig::default()).unwrap();
    assert!(value.get("browser_render").is_none());
    assert!(value.get("browser_wait_ms").is_none());
    assert!(value.get("browser_fallback").is_none());
    assert!(value.get("browser_concurrency").is_none());
    let cfg: JobConfig = serde_json::from_value(value).unwrap();
    assert!(!cfg.browser_fallback);
    assert_eq!(cfg.browser_concurrency, 2);
}

#[cfg(feature = "browser")]
#[tokio::test(flavor = "multi_thread")]
async fn real_browser_fallback_renders_javascript_and_preserves_http_failures() {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    let server = tokio::spawn(async move {
        loop {
            let (mut socket, _) = listener.accept().await.unwrap();
            tokio::spawn(async move {
                let mut request = Vec::new();
                while !request.windows(4).any(|part| part == b"\r\n\r\n") {
                    if request.len() > 8192 || socket.read_buf(&mut request).await.unwrap_or(0) == 0
                    {
                        return;
                    }
                }
                let line = String::from_utf8_lossy(&request);
                let (status, body) = if line.starts_with("GET /placeholder ") {
                    (
                        "200 OK",
                        r#"<article><h1>Loading</h1></article>
                        <script>
                        const title = document.querySelector('h1');
                        title.animate([{opacity:0},{opacity:1}], 300).onfinish =
                            () => title.textContent = 'Ready';
                        title.animate([{color:'blue'},{color:'red'}], 30000).pause();
                        </script>"#,
                    )
                } else if line.starts_with("GET /never-ready ") {
                    (
                        "200 OK",
                        r#"<article><h1>Stale</h1></article>
                        <script>document.querySelector('h1').animate([{opacity:0},{opacity:1}],30000)</script>"#,
                    )
                } else if line.starts_with("GET /blocked ") {
                    (
                        "403 Forbidden",
                        "<article><h1>Blocked content must be rejected</h1></article>",
                    )
                } else {
                    ("200 OK", "<html><body><script>setTimeout(() => {document.body.innerHTML='<article><h1>Pending</h1></article>'; const h=document.querySelector('h1'); h.animate([{opacity:0},{opacity:1}],250).onfinish=()=>h.textContent='Hydrated'; h.animate([{color:'red'},{color:'black'}],{duration:300,iterations:Infinity});},200);</script></body></html>")
                };
                let response = format!("HTTP/1.1 {status}\r\nContent-Type: text/html\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
                let _ = socket.write_all(response.as_bytes()).await;
            });
        }
    });
    let dir = tempfile::tempdir().unwrap();
    let mut cfg = config(
        dir.path(),
        &format!("http://{address}/shell\nhttp://{address}/blocked\n"),
    );
    cfg.row_selector = Some("article".into());
    cfg.browser_fallback = true;
    cfg.browser_wait_ms = 3000;
    cfg.browser_concurrency = 1;
    let session = Arc::new(Session::new());
    *session.retries.write().unwrap() = Some(0);
    let result = DatasetJob::new(cfg.clone(), session.clone())
        .unwrap()
        .run()
        .await;
    let report = result.unwrap();
    let errors =
        std::fs::read_to_string(cfg.output_dir.join("part-00000000.errors.jsonl")).unwrap();
    assert_eq!(report.records_written, 1, "{errors}");
    assert!(
        errors.contains("/blocked") && errors.contains("403"),
        "{errors}"
    );
    assert_eq!(report.pages_failed, 1);
    assert_eq!(records(&cfg, report.shards)[0]["title"], "Hydrated");

    // Existing rows do not trigger fallback. Force rendering to avoid saving
    // placeholder text and reject pages that never settle within the budget.
    let rendered = tempfile::tempdir().unwrap();
    let mut cfg = config(
        rendered.path(),
        &format!("http://{address}/placeholder\nhttp://{address}/never-ready\n"),
    );
    cfg.row_selector = Some("article".into());
    cfg.browser_render = true;
    cfg.browser_wait_ms = 2000;
    let report = DatasetJob::new(cfg.clone(), session)
        .unwrap()
        .run()
        .await
        .unwrap();
    server.abort();
    let errors =
        std::fs::read_to_string(cfg.output_dir.join("part-00000000.errors.jsonl")).unwrap();
    assert_eq!(report.records_written, 1, "{errors}");
    assert!(
        errors.contains("never-ready") && errors.contains("settle"),
        "{errors}"
    );
    assert_eq!(report.pages_failed, 1);
    assert_eq!(records(&cfg, report.shards)[0]["title"], "Ready");
}

#[test]
fn browser_wait_requires_a_rendering_mode_and_rows() {
    let dir = tempfile::tempdir().unwrap();
    let mut cfg = config(dir.path(), "http://example.test/");
    cfg.browser_wait_ms = 1000;
    let valid = |cfg: &JobConfig| DatasetJob::new(cfg.clone(), Arc::new(Session::new())).is_ok();
    assert!(!valid(&cfg));
    cfg.browser_render = true;
    assert!(!valid(&cfg));
    cfg.row_selector = Some("article".into());
    assert!(valid(&cfg));
    cfg.browser_fallback = true;
    assert!(!valid(&cfg));
    cfg.browser_render = false;
    cfg.browser_wait_ms = 30001;
    assert!(!valid(&cfg));
}

#[tokio::test]
async fn oversized_job_bodies_abort_before_eof_without_retries() {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    for headers in [
        "Content-Length: 1000\r\n\r\n",
        "Transfer-Encoding: chunked\r\n\r\n5\r\n12345\r\n",
    ] {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let server = tokio::spawn(async move {
            let (mut socket, _) = listener.accept().await.unwrap();
            let mut request = [0; 4096];
            assert!(socket.read(&mut request).await.unwrap() > 0);
            socket
                .write_all(format!("HTTP/1.1 200 OK\r\n{headers}").as_bytes())
                .await
                .unwrap();
            // Never finish the response or serve a retry.
            std::future::pending::<()>().await
        });
        let dir = tempfile::tempdir().unwrap();
        let mut cfg = config(dir.path(), &format!("http://{address}/"));
        cfg.max_response_bytes = 4;
        let job = DatasetJob::new(cfg.clone(), Arc::new(Session::new())).unwrap();
        let report = tokio::time::timeout(std::time::Duration::from_secs(5), job.run())
            .await
            .unwrap()
            .unwrap();
        server.abort();
        assert_eq!(report.pages_failed, 1);
        let errors =
            std::fs::read_to_string(cfg.output_dir.join("part-00000000.errors.jsonl")).unwrap();
        assert!(errors.contains("byte limit"), "{errors}");
    }
}
