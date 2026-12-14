# Europeana search filters

The frontend sends searches to `GET /api/europeana/search` on the local backend.
FastAPI forwards the search to Europeana using the key in `Backend/.env`. HTML
and JavaScript use the relative endpoint URL.

## Parameters

| Parameter | Use |
|---|---|
| `q` | Required search query, such as `Athens`. |
| `qf` | Repeatable filter expression, such as `TYPE:IMAGE` or `YEAR:[1900 TO 1950]`. |
| `reusability` | Reuse category, such as `open`. |
| `media`, `thumbnail` | Use `true` to require media or a thumbnail. |
| `theme` | Europeana thematic collection. |
| `sort` | Sort expression, such as `timestamp_created desc` for newest catalog entries. Omit it for relevance. |
| `start`, `rows` | One-based offset and page size. Defaults are 1 and 12. The backend accepts up to 50 records per request within the first 1,000 results. |

## Add a filter to the user search page

1. Add the HTML control inside `.filters-card` in
   [user_search.html](../user/user_search/user_search.html). This example adds a
   checkbox for records with open reuse rights.

   ```html
   <label class="checkbox-label">
     <input type="checkbox" name="open-reuse" />
     Ανοιχτή επαναχρησιμοποίηση
   </label>
   ```

2. In [user_search.js](../user/user_search/user_search.js), add this inside
   `loadResults()` after the `URLSearchParams` object is created and before
   `fetch()`.

   ```javascript
   if (filters.querySelector('[name="open-reuse"]').checked) {
     params.set("reusability", "open");
   }
   ```

3. Run a search, then toggle the checkbox. The user search page already listens
   for changes inside `.filters-card` and reloads the first page after the
   first search. In the browser's Network tab, check that the request includes
   `reusability=open` when checked.

## Combine filters in JavaScript

Use `append()` for each separate `qf` expression. Use `set()` for a single-value
parameter. Separate `qf` values narrow the results together. For alternatives
within one category, put the `OR` expression in a single `qf` value.

```javascript
const params = new URLSearchParams({ q: "Athens", rows: "6" });
params.append("qf", "TYPE:IMAGE");
params.append("qf", "YEAR:[1900 TO 1950]");
params.set("thumbnail", "true");

const response = await fetch(`/api/europeana/search?${params}`);
const data = await response.json();
if (!response.ok) {
  throw new Error(typeof data.detail === "string" ? data.detail : "Search failed.");
}
// Render data.items and use data.total for the result count.
```

A successful search returns `items`, `total`, `start`, and `rows`. An empty
`items` array means the current page has no results. Individual records can
have missing fields, so the UI should use placeholders where needed.

## Extend the supported parameters

A new filter expression passed through `qf` uses the existing endpoint as-is.
For a new named Europeana search parameter, add it to `SEARCH_FILTERS` in
[Backend/europeana.py](../../Backend/europeana.py). Set its value to `True` for
a repeatable parameter or `False` for a single-value parameter. Restart the
backend after editing that list.

- [Europeana Search API documentation](https://europeana.atlassian.net/wiki/spaces/EF/pages/2385739812/Search)
- [Local FastAPI docs](http://127.0.0.1:5000/docs)
