import re
import xml.etree.ElementTree as ET
from datetime import datetime
import requests
from flask import Flask, jsonify, render_template

app = Flask(__name__)

# URL of the BigQuery Release Notes RSS Feed
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# Namespace for Atom feed parsing
ATOM_NS = {"atom": "http://www.w3.org/2005/Atom"}

def parse_date(date_str):
    """
    Parses ISO-8601 date string to a user-friendly format.
    E.g. '2026-06-16T12:00:00Z' -> 'Jun 16, 2026'
    """
    try:
        # Standard ISO-8601 formatting usually ends with Z or +offset
        # Stripping fractional seconds if any, and parsing
        date_clean = re.sub(r'\.\d+', '', date_str.replace('Z', '+00:00'))
        dt = datetime.fromisoformat(date_clean)
        return dt.strftime("%b %d, %Y")
    except Exception:
        return date_str

def clean_html_for_tweet(html_content):
    """
    Converts HTML release note description into a concise plain-text snippet for tweeting.
    """
    if not html_content:
        return ""
    # Remove HTML tags
    text = re.sub(r'<[^>]+>', ' ', html_content)
    # Remove extra spaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def get_releases():
    try:
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36"
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        
        # Parse Atom Feed XML
        root = ET.fromstring(response.content)
        releases = []
        
        # Locate entry elements
        for entry in root.findall("atom:entry", ATOM_NS):
            title_el = entry.find("atom:title", ATOM_NS)
            id_el = entry.find("atom:id", ATOM_NS)
            updated_el = entry.find("atom:updated", ATOM_NS)
            content_el = entry.find("atom:content", ATOM_NS)
            link_el = entry.find("atom:link", ATOM_NS)
            
            title = title_el.text if title_el is not None else "No Title"
            entry_id = id_el.text if id_el is not None else ""
            updated_raw = updated_el.text if updated_el is not None else ""
            content_html = content_el.text if content_el is not None else ""
            
            # Extract link if available
            link = ""
            if link_el is not None:
                link = link_el.attrib.get("href", "")
            if not link and entry_id.startswith("http"):
                link = entry_id
                
            formatted_date = parse_date(updated_raw)
            tweet_text = clean_html_for_tweet(content_html)
            
            # Truncate tweet text preview if excessively long
            # Twitter allows 280 chars. Let's make a snippet of ~180 chars plus a link.
            tweet_snippet = tweet_text
            if len(tweet_snippet) > 180:
                tweet_snippet = tweet_snippet[:177] + "..."

            releases.append({
                "id": entry_id,
                "title": title,
                "date_raw": updated_raw,
                "date": formatted_date,
                "content": content_html,
                "link": link,
                "tweet_text": tweet_snippet
            })
            
        return jsonify({"success": True, "releases": releases})
        
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
