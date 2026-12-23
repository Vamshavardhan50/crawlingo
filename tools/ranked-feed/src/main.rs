// Build the same dataset writer without linking the crawler's browser or TLS stack.
#[path = "../../../src/dataset/ranked_feed.rs"]
mod ranked_feed;

use std::{
    error::Error,
    fs::File,
    io::{self, BufWriter},
};

fn main() -> Result<(), Box<dyn Error>> {
    let mut args = std::env::args_os().skip(1);
    let path = args.next().ok_or("expected a new output path")?;
    if args.next().is_some() {
        return Err("expected a single output path".into());
    }
    let file = File::create_new(path)?;
    let writer = BufWriter::with_capacity(256 * 1024, &file);
    ranked_feed::write_ranked_domains(io::stdin().lock(), writer, 1_000_000)?;
    file.sync_all()?;
    Ok(())
}
