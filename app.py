import logging
import re
from datetime import datetime
import feedparser
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)
logging.basicConfig(level=logging.INFO)

# A simple in-memory store for posts just for demo purposes
# (Usually we would use a database, but this matches requirements for a simple web app)
posts_db = []

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def clean_html_summary(summary):
    # Some basic HTML cleaning or parsing helper if needed, but feedparser preserves html
    return summary

def parse_pub_date(entry):
    # Try parsing published or updated date
    for date_key in ('published_parsed', 'updated_parsed', 'created_parsed'):
        if entry.get(date_key):
            struct = entry[date_key]
            return datetime(*struct[:6]).strftime("%Y-%m-%d")
    return "Unknown Date"

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def get_releases():
    try:
        logging.info("Fetching BigQuery release notes...")
        feed = feedparser.parse(FEED_URL)
        
        if feed.bozo:
            logging.warning(f"Feed bozo exception: {feed.bozo_exception}")
            
        releases = []
        for index, entry in enumerate(feed.entries):
            # Extract basic info
            title = entry.get("title", "No Title")
            summary = entry.get("summary", "") or entry.get("description", "")
            link = entry.get("link", "")
            pub_date = parse_pub_date(entry)
            
            # Unique id for selection
            entry_id = entry.get("id", f"release-{index}")
            
            releases.append({
                "id": entry_id,
                "title": title,
                "summary": summary,
                "link": link,
                "date": pub_date
            })
            
        return jsonify({"success": True, "releases": releases})
    except Exception as e:
        logging.error(f"Error fetching release notes: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/posts", methods=["GET", "POST"])
def manage_posts():
    if request.method == "POST":
        data = request.json or {}
        title = data.get("title")
        content = data.get("content")
        release_id = data.get("release_id")
        
        if not title or not content:
            return jsonify({"success": False, "error": "Title and content are required"}), 400
            
        new_post = {
            "id": len(posts_db) + 1,
            "title": title,
            "content": content,
            "release_id": release_id,
            "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        }
        posts_db.insert(0, new_post) # latest first
        logging.info(f"Created new post: {title}")
        return jsonify({"success": True, "post": new_post})
        
    return jsonify({"success": True, "posts": posts_db})

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
