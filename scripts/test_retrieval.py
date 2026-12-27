import httpx 

url = "https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json"

response = httpx.get(url)

headers = {
    "User-Agent": "Dyl Z dylun05@gmail.com"
}

body = response.
print(response)
