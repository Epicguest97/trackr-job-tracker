/** Calendar day (UTC) as yyyy-mm-dd, so dates compare by day and not by time. */
function utcDay(value) {
  return new Date(value).toISOString().slice(0, 10);
}

module.exports = { utcDay };
