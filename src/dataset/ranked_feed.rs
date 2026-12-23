//! Stream a two-column, headerless rank/domain CSV into validated JSONL.
use serde::Serialize;
use std::collections::HashSet;
use std::error::Error;
use std::io::{Read, Write};

#[derive(Serialize)]
struct RankedDomain<'a> {
    rank: usize,
    domain: &'a str,
}

/// Checks consecutive ranks and ASCII-case-insensitive uniqueness before writing each row.
/// Callers should publish the output only after this returns successfully.
pub fn write_ranked_domains(
    input: impl Read,
    mut output: impl Write,
    expected: usize,
) -> Result<(), Box<dyn Error>> {
    let mut csv = csv::ReaderBuilder::new()
        .has_headers(false)
        .from_reader(input);
    let mut row = csv::StringRecord::new();
    let mut seen = HashSet::with_capacity(expected.min(1_000_000));
    while csv.read_record(&mut row)? {
        let rank = seen.len() + 1;
        let domain = row.get(1).ok_or("missing domain")?;
        if rank > expected
            || row.len() != 2
            || row[0].parse::<usize>()? != rank
            || domain.is_empty()
            || domain.contains(char::is_whitespace)
            || !seen.insert(domain.to_ascii_lowercase())
        {
            return Err(format!("invalid rank, domain or duplicate at row {rank}").into());
        }
        serde_json::to_writer(&mut output, &RankedDomain { rank, domain })?;
        output.write_all(b"\n")?;
    }
    if seen.len() != expected {
        return Err(format!("expected {expected} unique domains, got {}", seen.len()).into());
    }
    output.flush()?;
    Ok(())
}
