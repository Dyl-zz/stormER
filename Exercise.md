# Exercise 2 — Retrieve Apple's financial data

**Working file** `scripts/test_retrieval.py`  
**Current checkpoint** The SEC returned `403 Forbidden`. Start with the request below.

This is a replaceable practice sheet. Keep your solution in the Python file so you can replace this document with the next exercise.

## How the request works

1. `httpx.get(url, ...)` sends an HTTP GET request and returns a response object.
2. `response.status_code` tells you how the server handled the request.
3. `response.json()` parses the response body into Python values. Leaving off the parentheses gives you the method itself.
4. For a dictionary, use `data.keys()` to explore it and `data["key"]` to retrieve a value. For a list, use an index such as `observations[0]`.

## First, investigate the 403

The server refused this request. The status alone doesn't tell you why. An error page may contain HTML, so check the status before parsing JSON.

Use this starting point. Replace the example User-Agent with your name or organization and a real contact email. Keep personal contact details out of commits.

```python
import httpx

url = "https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json"
headers = {"User-Agent": "Your Name your.email@example.com"}

response = httpx.get(url, headers=headers, timeout=30)
print(response.status_code)
print(response.headers.get("content-type"))

if not response.is_success:
    print(response.text[:500])
    response.raise_for_status()

data = response.json()
```

Run from the project root.

```bash
.venv/bin/python scripts/test_retrieval.py
```

If you still get 403, check that you replaced the placeholder and passed `headers=headers`. Read the short response preview for an explanation. Avoid repeated requests while blocked. See the [SEC developer resources](https://www.sec.gov/developer) for access guidance. Keep the status and error text for debugging.

## A — Explore an unfamiliar API

Without printing the entire response, answer these questions.

- [ ] What are the top-level keys?
- [ ] What is the company's name?
- [ ] What Python type is the value under `facts`?
- [ ] Which accounting taxonomies are available under `facts`?
- [ ] How many financial concepts are under `us-gaap`?

Useful tools include `type(value)`, `dictionary.keys()` and `len(collection)`.

## B — Navigate nested dictionaries

```text
data
├── cik
├── entityName
└── facts
    ├── dei
    └── us-gaap
        ├── Assets
        ├── AssetsCurrent
        │   ├── label
        │   ├── description
        │   └── units
        │       └── USD
        │           ├── observation
        │           └── ...
        └── LiabilitiesCurrent
```

- [ ] Print the description of `AssetsCurrent`.
- [ ] Count the historical USD observations for current assets.
- [ ] Print the first and last observations.
- [ ] List the keys in one observation. Which identify the value, reporting date and filing?

**Checkpoint** Pause here to review your code and output before writing the function.

## C — Write a reusable function

```python
def get_metric(data: dict, metric: str) -> list:
    # Your implementation here
    pass
```

Use the downloaded data for both calls.

```python
assets = get_metric(data, "AssetsCurrent")
liabilities = get_metric(data, "LiabilitiesCurrent")
```

- [ ] Return the requested metric's USD observations.
- [ ] Handle missing metrics or missing USD observations gracefully. Decide what to return and test that behavior.
- [ ] Make no additional HTTP requests inside the function.

## D — Calculate Apple's current ratio

```text
Current ratio = current assets / current liabilities
```

- [ ] Choose an appropriate filing and explain your selection rule.
- [ ] Match the reporting period end, filing accession number and units across both inputs. Don't assume the last two list entries represent a matching pair.
- [ ] Handle missing matches and zero liabilities.
- [ ] Print both inputs, the reporting date, filing identifier and calculated ratio.

**Design question** If a later filing repeats an earlier period's figures, how will you distinguish the filing date from the date the figures describe?
