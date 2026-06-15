import re
import html
import time
import requests
import xml.etree.ElementTree as ET
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION = 300  # 5 minutes in seconds

# Simple in-memory cache
cache = {
    "data": None,
    "last_updated": 0
}

def clean_html_to_text(html_content):
    """Converts HTML release note body to plain text suitable for a Tweet."""
    # Convert list items to bullet points
    text = re.sub(r'<li>', '• ', html_content)
    text = re.sub(r'</li>', '\n', text)
    # Convert paragraphs to newlines
    text = re.sub(r'</p>', '\n\n', text)
    # Convert line breaks
    text = re.sub(r'<br\s*/?>', '\n', text)
    # Convert code blocks to backticks
    text = re.sub(r'<code>(.*?)</code>', r'`\1`', text)
    # Convert bold tags to simple text
    text = re.sub(r'<strong>(.*?)</strong>', r'\1', text)
    text = re.sub(r'<b>(.*?)</b>', r'\1', text)
    # Strip all other HTML tags
    text = re.sub(r'<[^>]+>', '', text)
    # Unescape HTML entities (e.g. &amp;, &quot;, &#39;)
    text = html.unescape(text)
    # Normalize spacing
    text = re.sub(r' +', ' ', text)
    text = re.sub(r'\n\s*\n+', '\n\n', text)
    return text.strip()

def parse_entry_content(content_html):
    """Splits the HTML content of a day's entry into list of updates by category."""
    if not content_html:
        return []
        
    # Split content by <h3>Category</h3> tags
    parts = re.split(r'<h3>(.*?)</h3>', content_html)
    updates = []
    
    # Re.split returns: [text_before, cat1, body1, cat2, body2, ...]
    # If the first part has text (usually not, but just in case), we can group under 'General'
    initial_text = parts[0].strip() if parts else ""
    if initial_text and not initial_text.isspace():
        updates.append({
            'category': 'General',
            'body': initial_text
        })
        
    for i in range(1, len(parts), 2):
        if i + 1 < len(parts):
            category = parts[i].strip()
            body = parts[i+1].strip()
            if body:
                updates.append({
                    'category': category,
                    'body': body
                })
    return updates

def fetch_and_parse_feed():
    """Fetches the XML feed from Google Cloud and parses it."""
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    
    response = requests.get(FEED_URL, headers=headers)
    response.raise_for_status()
    
    # XML structure parsing
    root = ET.fromstring(response.content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    parsed_updates = []
    
    for entry in root.findall('atom:entry', ns):
        title_el = entry.find('atom:title', ns)
        date_str = title_el.text.strip() if title_el is not None else "Unknown Date"
        
        updated_el = entry.find('atom:updated', ns)
        updated_iso = updated_el.text.strip() if updated_el is not None else ""
        
        link_el = entry.find('atom:link[@rel="alternate"]', ns)
        if link_el is None:
            link_el = entry.find('atom:link', ns)
        link = link_el.attrib.get('href', '') if link_el is not None else ''
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ''
        
        # Split entry html into separate updates by category
        raw_updates = parse_entry_content(content_html)
        
        for idx, update in enumerate(raw_updates):
            # Formulate a stable unique ID
            update_id = f"{updated_iso.split('T')[0]}_{idx}"
            parsed_updates.append({
                'id': update_id,
                'date': date_str,
                'updated_iso': updated_iso,
                'link': link,
                'category': update['category'],
                'body': update['body'],
                'text': clean_html_to_text(update['body'])
            })
            
    return parsed_updates

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    if force_refresh or not cache["data"] or (current_time - cache["last_updated"] > CACHE_DURATION):
        try:
            updates = fetch_and_parse_feed()
            cache["data"] = updates
            cache["last_updated"] = current_time
            return jsonify({
                "status": "success",
                "source": "live",
                "count": len(updates),
                "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache["last_updated"])),
                "updates": updates
            })
        except Exception as e:
            # If fetch fails but we have cached data, return the cache with a warning
            if cache["data"]:
                return jsonify({
                    "status": "warning",
                    "source": "cache_fallback",
                    "error": str(e),
                    "count": len(cache["data"]),
                    "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache["last_updated"])),
                    "updates": cache["data"]
                })
            else:
                return jsonify({
                    "status": "error",
                    "error": str(e)
                }), 500
    
    return jsonify({
        "status": "success",
        "source": "cache",
        "count": len(cache["data"]),
        "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache["last_updated"])),
        "updates": cache["data"]
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
