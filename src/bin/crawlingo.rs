//! `crawlingo` — the native Rust command-line interface for the Crawlingo engine.
//!
//! ## Subcommands
//!
//! | Command  | Description |
//! |----------|-------------|
//! | `dataset` | Validate, export or resume a JSON dataset job. |
//! | `fetch`  | Fetch a single URL and print the page HTML or markdown. |
//! | `crawl`  | Multi-page crawl: follow links, extract fields, output JSON/CSV. |
//! | `sitemap`| Parse and list all URLs in a sitemap (or sitemap index). |
//! | `download` | Download a file to disk, with optional resume. |
//!
//! ## Configuration
//! All subcommands read `CRAWLINGO_*` environment variables for defaults (proxy, rate limit, etc.)
//! via [`crawlingo::config::CrawlingoConfig::load`]. Command-line flags always override them.

#[cfg(feature = "cli")]
fn main() {
    use clap::{Parser, Subcommand};
    use crawlingo::config::CrawlingoConfig;
    use crawlingo::crawl::crawler::Crawler;
    use crawlingo::crawl::sitemap::{parse_sitemap, ParsedSitemap};
    use crawlingo::dataset::builder::DatasetField;
    use crawlingo::engine::download::Downloader;
    use crawlingo::engine::session::Session;
    use std::sync::Arc;

    #[derive(Parser)]
    #[command(
        name = "crawlingo",
        version = env!("CARGO_PKG_VERSION"),
        about = "Crawlingo — web dataset generation engine",
        long_about = None,
    )]
    struct Cli {
        /// Path to a TOML or JSON config file. Merged with CRAWLINGO_* env vars.
        #[arg(long, global = true, env = "CRAWLINGO_CONFIG")]
        config: Option<std::path::PathBuf>,

        /// Proxy URL (overrides config). E.g. `http://user:pass@host:port`.
        #[arg(long, global = true, env = "CRAWLINGO_PROXY")]
        proxy: Option<String>,

        /// Requests per second rate limit (overrides config).
        #[arg(long, global = true, env = "CRAWLINGO_RATE_LIMIT_RPS")]
        rate_limit_rps: Option<f64>,

        /// Request timeout in seconds (overrides config).
        #[arg(long, global = true, env = "CRAWLINGO_TIMEOUT_SECONDS")]
        timeout: Option<u64>,

        #[command(subcommand)]
        command: Commands,
    }

    #[derive(Subcommand)]
    enum Commands {
        /// Generate or resume a bounded dataset job from a JSON configuration file.
        Dataset { job: std::path::PathBuf },
        /// Fetch a single URL and print its content.
        Fetch {
            /// The URL to fetch.
            url: String,

            /// Print as Markdown instead of raw HTML.
            #[arg(long)]
            markdown: bool,

            /// Use the stealthy browser-fingerprint fetcher tier.
            #[arg(long)]
            stealthy: bool,
        },

        /// Crawl multiple pages, extract fields, and output results as JSON.
        Crawl {
            /// The starting URL.
            url: String,

            /// CSS selector of links to follow (e.g. `a`).
            #[arg(long, default_value = "a")]
            follow: String,

            /// Maximum number of pages to crawl.
            #[arg(long, default_value = "10")]
            limit: usize,

            /// Maximum crawl depth.
            #[arg(long, default_value = "3")]
            depth: usize,

            /// Number of concurrent workers.
            #[arg(long, default_value = "2")]
            concurrency: usize,

            /// Politeness delay between requests, in seconds.
            #[arg(long, default_value = "0", value_parser = parse_delay)]
            delay: f64,

            /// Field definitions as `name:css_selector` pairs (repeatable).
            /// E.g. `--field title:h1 --field price:.price`
            #[arg(long = "field", value_name = "NAME:SELECTOR", value_parser = parse_field)]
            fields: Vec<(String, String)>,

            /// Output format: `json` (default) or `csv`.
            #[arg(long, default_value = "json", value_parser = ["json", "csv"])]
            output: String,

            /// Persist crawl state to this path for resumable crawling.
            #[arg(long)]
            resume: Option<std::path::PathBuf>,
        },

        /// Fetch and parse a sitemap, listing all discovered URLs.
        Sitemap {
            /// The sitemap URL (or page URL — crawlingo will append `/sitemap.xml`).
            url: String,

            /// Print only the loc URLs (one per line) instead of formatted output.
            #[arg(long)]
            urls_only: bool,

            /// Maximum sitemap-index nesting depth.
            #[arg(long, default_value = "5")]
            max_depth: usize,
        },

        /// Download a file from a URL to disk.
        Download {
            /// The URL to download.
            url: String,

            /// Destination file path.
            #[arg(long, short)]
            output: std::path::PathBuf,

            /// Skip resuming a partial download (always restart from byte 0).
            #[arg(long)]
            no_resume: bool,

            /// Maximum bytes to download.
            #[arg(long)]
            max_bytes: Option<u64>,
        },
    }

    let cli = Cli::parse();

    // Initialize tracing to stderr.
    tracing_subscriber::fmt()
        .with_writer(std::io::stderr)
        .compact()
        .init();

    // Load config (file + env), then build Session.
    let config_path = cli.config.as_deref();
    let mut config = CrawlingoConfig::load(config_path).unwrap_or_else(|e| {
        eprintln!("{e}");
        std::process::exit(1);
    });

    // Apply CLI overrides on top of config.
    if let Some(proxy) = cli.proxy {
        config.proxy = Some(proxy);
    }
    if let Some(rps) = cli.rate_limit_rps {
        config.rate_limit_rps = rps;
    }
    if let Some(timeout) = cli.timeout {
        config.timeout_seconds = timeout;
    }
    if let Err(error) = config.validate() {
        eprintln!("{error}");
        std::process::exit(1);
    }
    let timeout_seconds = if config.timeout_seconds == 0 {
        30
    } else {
        config.timeout_seconds
    };

    let session = Arc::new(Session::from_config(&config));

    match cli.command {
        Commands::Dataset { job } => {
            let result = (|| -> crawlingo::error::Result<_> {
                let config = read_job(&job)?;
                let job = crawlingo::dataset::DatasetJob::new(config, session)?;
                crawlingo::TOKIO_RUNTIME.block_on(async {
                    let cancel = job.cancellation.clone();
                    let signal = tokio::spawn(async move {
                        #[cfg(unix)]
                        {
                            match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
                                Ok(mut terminate) => {
                                    tokio::select! {
                                        result = tokio::signal::ctrl_c() => { if result.is_ok() { cancel.cancel(); } },
                                        _ = terminate.recv() => cancel.cancel(),
                                    }
                                }
                                Err(_) => { if tokio::signal::ctrl_c().await.is_ok() { cancel.cancel(); } }
                            }
                        }
                        #[cfg(not(unix))]
                        if tokio::signal::ctrl_c().await.is_ok() { cancel.cancel(); }
                    });
                    let report = job.run().await;
                    signal.abort();
                    report
                })
            })();
            match result {
                Ok(report) => {
                    println!("{}", serde_json::to_string_pretty(&report).unwrap());
                    if report.pages_failed > 0 || report.records_rejected > 0 || report.cancelled {
                        std::process::exit(2);
                    }
                }
                Err(e) => {
                    eprintln!("{e}");
                    std::process::exit(1);
                }
            }
        }
        Commands::Fetch {
            url,
            markdown,
            stealthy,
        } => {
            use crawlingo::engine::fetcher::{FetchRequest, FetcherTier};
            use crawlingo::parser::streaming::HtmlParser;

            let req = FetchRequest {
                url: url.clone(),
                tier: if stealthy {
                    FetcherTier::Stealthy
                } else {
                    FetcherTier::Standard
                },
                browser_profile: None,
                headers: session.read_headers(),
                cookies: session.read_cookies(),
                proxy: session.get_next_proxy(),
                timeout: std::time::Duration::from_secs(timeout_seconds),
                retries: 2,
            };

            let rt = tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
                .unwrap();

            let result = rt.block_on(async {
                let manager = session.fetch_manager();
                let resp = manager.dispatch(req).await?;
                let page = HtmlParser::parse(resp)?;
                Ok::<_, crawlingo::error::CrawlingoError>(page)
            });

            match result {
                Ok(page) => {
                    if markdown {
                        println!(
                            "{}",
                            crawlingo::parser::document::Page::render_markdown(page.dom_tree())
                        );
                    } else {
                        println!("{}", page.html());
                    }
                }
                Err(e) => {
                    eprintln!("error: {e}");
                    std::process::exit(1);
                }
            }
        }

        Commands::Crawl {
            url,
            follow,
            limit,
            depth,
            concurrency,
            delay,
            fields,
            output,
            resume,
        } => {
            let mut names = std::collections::HashSet::new();
            for (name, _) in &fields {
                if !names.insert(name) {
                    eprintln!("Duplicate --field name '{name}'");
                    std::process::exit(2);
                }
            }
            let dataset_fields: Vec<DatasetField> = fields
                .into_iter()
                .map(|(name, selector)| DatasetField {
                    name,
                    selector,
                    selector_type: "css".to_string(),
                    #[cfg(feature = "python")]
                    transform: None,
                    default: None,
                    extract_type: Default::default(),
                })
                .collect();

            let crawler_result = if let Some(resume_path) = resume {
                Crawler::resumable(&url, session.clone(), &resume_path)
            } else {
                Ok(Crawler::new(&url, session.clone()))
            };

            let mut crawler = match crawler_result {
                Ok(c) => c,
                Err(e) => {
                    eprintln!("error: {e}");
                    std::process::exit(1);
                }
            };
            crawler.follow_selector = follow;
            crawler.limit = limit;
            crawler.max_depth = depth;
            crawler.concurrency = concurrency;
            crawler.delay_seconds = delay;
            crawler.fields = dataset_fields;

            match crawler.crawl() {
                Ok(results) => {
                    if output == "csv" {
                        // Simple CSV output.
                        if results.is_empty() {
                            eprintln!("No results.");
                            return;
                        }
                        // Header
                        let headers: Vec<String> = {
                            let mut h = vec!["url".to_string(), "timestamp".to_string()];
                            h.extend(results[0].fields.keys().cloned());
                            h
                        };
                        println!(
                            "{}",
                            headers
                                .iter()
                                .map(|h| csv_escape(h))
                                .collect::<Vec<_>>()
                                .join(",")
                        );
                        for r in &results.results {
                            let mut row =
                                vec![csv_escape(&r.url), csv_escape(&r.timestamp.to_rfc3339())];
                            for key in headers.iter().skip(2) {
                                row.push(csv_escape(
                                    r.fields.get(key).map(String::as_str).unwrap_or(""),
                                ));
                            }
                            println!("{}", row.join(","));
                        }
                    } else {
                        println!(
                            "{}",
                            serde_json::to_string_pretty(&results).unwrap_or_default()
                        );
                    }
                }
                Err(e) => {
                    eprintln!("error: {e}");
                    std::process::exit(1);
                }
            }
        }

        Commands::Sitemap {
            url,
            urls_only,
            max_depth,
        } => {
            // If the URL looks like a page rather than a sitemap, try appending /sitemap.xml.
            let sitemap_url = if url.ends_with(".xml") || url.ends_with(".xml.gz") {
                url.clone()
            } else {
                crawlingo::crawl::sitemap::sitemap_url_for_origin(&url)
            };

            let rt = tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
                .unwrap();

            let result = rt.block_on(async {
                let manager = session.fetch_manager();
                let req = crawlingo::engine::fetcher::FetchRequest {
                    url: sitemap_url.clone(),
                    tier: crawlingo::engine::fetcher::FetcherTier::Standard,
                    browser_profile: None,
                    headers: session.read_headers(),
                    cookies: session.read_cookies(),
                    proxy: session.get_next_proxy(),
                    timeout: std::time::Duration::from_secs(timeout_seconds),
                    retries: 2,
                };
                let resp = manager.dispatch(req).await?;
                Ok::<_, crawlingo::error::CrawlingoError>(resp.body.to_vec())
            });

            match result {
                Ok(ref xml_vec) => {
                    let _ = max_depth; // Used when doing recursive index, not in this simplified path
                    match parse_sitemap(xml_vec.as_slice()) {
                        Ok(ParsedSitemap::Urlset(entries)) => {
                            if urls_only {
                                for e in &entries {
                                    println!("{}", e.loc);
                                }
                            } else {
                                eprintln!("Sitemap: {} ({} URLs)", sitemap_url, entries.len());
                                for e in &entries {
                                    let meta = [
                                        e.lastmod.as_deref().map(|v| format!("lastmod={v}")),
                                        e.changefreq.as_deref().map(|v| format!("changefreq={v}")),
                                        e.priority.as_deref().map(|v| format!("priority={v}")),
                                    ]
                                    .into_iter()
                                    .flatten()
                                    .collect::<Vec<_>>()
                                    .join(" ");
                                    if meta.is_empty() {
                                        println!("{}", e.loc);
                                    } else {
                                        println!("{} [{}]", e.loc, meta);
                                    }
                                }
                            }
                        }
                        Ok(ParsedSitemap::Index(entries)) => {
                            if urls_only {
                                for e in &entries {
                                    println!("{}", e.loc);
                                }
                            } else {
                                eprintln!(
                                    "Sitemap index: {} ({} child sitemaps)",
                                    sitemap_url,
                                    entries.len()
                                );
                                for e in &entries {
                                    println!("{}", e.loc);
                                }
                            }
                        }
                        Err(e) => {
                            eprintln!("error parsing sitemap: {e}");
                            std::process::exit(1);
                        }
                    }
                }
                Err(e) => {
                    eprintln!("error fetching sitemap: {e}");
                    std::process::exit(1);
                }
            }
        }

        Commands::Download {
            url,
            output,
            no_resume,
            max_bytes,
        } => {
            let mut dl = Downloader::new(session).with_resume(!no_resume);
            if let Some(max) = max_bytes {
                dl = dl.with_max_bytes(max);
            }
            match dl.download_to_file(&url, &output) {
                Ok(result) => {
                    eprintln!(
                        "Downloaded {} bytes ({}) → {} [HTTP {}]{}",
                        result.bytes_written,
                        result.content_type,
                        output.display(),
                        result.status,
                        if result.resumed { " (resumed)" } else { "" },
                    );
                    if let Some(fname) = result.suggested_filename {
                        eprintln!("Filename hint: {fname}");
                    }
                }
                Err(e) => {
                    eprintln!("error: {e}");
                    std::process::exit(1);
                }
            }
        }
    }
}

#[cfg(feature = "cli")]
fn read_job(path: &std::path::Path) -> crawlingo::error::Result<crawlingo::dataset::JobConfig> {
    use crawlingo::error::CrawlingoError::ConfigError;
    let data = std::fs::read_to_string(path)
        .map_err(|e| ConfigError(format!("Cannot read job '{}': {e}", path.display())))?;
    serde_json::from_str(data.trim_start_matches('\u{feff}'))
        .map_err(|e| ConfigError(format!("Invalid job '{}': {e}", path.display())))
}

#[cfg(feature = "cli")]
fn parse_field(raw: &str) -> Result<(String, String), &'static str> {
    let (name, selector) = raw.split_once(':').unwrap_or_default();
    let (name, selector) = (name.trim(), selector.trim());
    if name.is_empty() || selector.is_empty() {
        return Err("expected NAME:SELECTOR, for example title:h1");
    }
    Ok((name.into(), selector.into()))
}

#[cfg(feature = "cli")]
fn parse_delay(raw: &str) -> Result<f64, &'static str> {
    raw.parse::<f64>()
        .ok()
        .filter(|value| std::time::Duration::try_from_secs_f64(*value).is_ok())
        .ok_or("expected a finite, nonnegative duration in seconds")
}

/// Minimal CSV cell escaping: wrap in quotes and double any internal quotes.
#[cfg(feature = "cli")]
fn csv_escape(s: &str) -> String {
    if s.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s.to_string()
    }
}

#[cfg(all(test, feature = "cli"))]
mod tests {
    use super::*;

    #[test]
    fn validates_fields_delays_and_csv_without_network_access() {
        for invalid in ["title", " :h1", "price: "] {
            assert!(parse_field(invalid).is_err());
        }
        assert_eq!(
            parse_field(" title: td:nth-child(2)").unwrap().1,
            "td:nth-child(2)"
        );
        for invalid in ["-1", "inf", "NaN", "1e30"] {
            assert!(parse_delay(invalid).is_err());
        }
        assert_eq!(csv_escape("name,price"), "\"name,price\"");
        assert_eq!(csv_escape("A\rB"), "\"A\rB\"");
    }

    #[test]
    fn job_reader_handles_bom_and_reports_missing_paths() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("local.job.json");
        assert!(read_job(&path)
            .unwrap_err()
            .to_string()
            .contains("local.job.json"));
        std::fs::write(&path, "\u{feff}{\"urls_file\":\"urls.txt\"}").unwrap();
        assert_eq!(
            read_job(&path).unwrap().urls_file,
            std::path::Path::new("urls.txt")
        );
    }
}

#[cfg(not(feature = "cli"))]
fn main() {
    eprintln!("This binary requires the 'cli' feature. Build with: cargo build --features cli");
    std::process::exit(1);
}
