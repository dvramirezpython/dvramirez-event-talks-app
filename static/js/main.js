document.addEventListener("DOMContentLoaded", () => {
  // Global States
  let releases = [];
  let selectedRelease = null;

  // DOM Elements
  const refreshBtn = document.getElementById("refreshBtn");
  const releasesList = document.getElementById("releasesList");
  const releaseCount = document.getElementById("releaseCount");
  
  const tabCreate = document.getElementById("tabCreate");
  const tabFeed = document.getElementById("tabFeed");
  const composeContainer = document.getElementById("composeContainer");
  const postsFeedContainer = document.getElementById("postsFeedContainer");

  const selectedReleasePreview = document.getElementById("selectedReleasePreview");
  const postForm = document.getElementById("postForm");
  const postTitle = document.getElementById("postTitle");
  const postContent = document.getElementById("postContent");

  // Switch tabs
  tabCreate.addEventListener("click", () => {
    tabCreate.classList.add("active");
    tabFeed.classList.remove("active");
    composeContainer.style.display = "flex";
    postsFeedContainer.style.display = "none";
  });

  tabFeed.addEventListener("click", () => {
    tabFeed.classList.add("active");
    tabCreate.classList.remove("active");
    postsFeedContainer.style.display = "flex";
    composeContainer.style.display = "none";
    loadPosts();
  });

  // Load Release Notes
  async function fetchReleases() {
    refreshBtn.classList.add("loading");
    refreshBtn.disabled = true;
    releasesList.innerHTML = `<div class="empty-state">Fetching latest release notes...</div>`;

    try {
      const response = await fetch("/api/releases");
      const data = await response.json();
      
      if (data.success && data.releases) {
        releases = data.releases;
        renderReleases();
      } else {
        releasesList.innerHTML = `<div class="empty-state" style="color: #ef4444;">Failed to load releases: ${data.error || 'Unknown error'}</div>`;
      }
    } catch (error) {
      console.error(error);
      releasesList.innerHTML = `<div class="empty-state" style="color: #ef4444;">Connection error fetching release notes.</div>`;
    } finally {
      refreshBtn.classList.remove("loading");
      refreshBtn.disabled = false;
    }
  }

  // Render Release Notes in List
  function renderReleases() {
    if (releases.length === 0) {
      releasesList.innerHTML = `<div class="empty-state">No release notes found.</div>`;
      releaseCount.textContent = "0 updates";
      return;
    }

    releaseCount.textContent = `${releases.length} updates`;
    releasesList.innerHTML = "";

    releases.forEach(release => {
      const card = document.createElement("div");
      card.className = "release-card";
      if (selectedRelease && selectedRelease.id === release.id) {
        card.classList.add("selected");
      }

      card.innerHTML = `
        <div class="release-meta">
          <span class="release-date">${release.date}</span>
        </div>
        <h3>${release.title}</h3>
        <div class="release-summary">${release.summary}</div>
      `;

      card.addEventListener("click", () => {
        // Toggle selected styling
        document.querySelectorAll(".release-card").forEach(c => c.classList.remove("selected"));
        card.classList.add("selected");
        
        selectReleaseForPost(release);
      });

      releasesList.appendChild(card);
    });
  }

  // Select a release and set up composer
  function selectReleaseForPost(release) {
    selectedRelease = release;
    
    // Update Composer UI preview
    selectedReleasePreview.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 0.25rem;">
        <h4 style="color: var(--accent-color);">Drafting for release:</h4>
        <span style="font-size:0.75rem; color: var(--text-muted);">${release.date}</span>
      </div>
      <p style="font-weight:600; margin-bottom:0.25rem;">${release.title}</p>
      <div style="font-size: 0.8rem; color: var(--text-secondary); max-height: 80px; overflow:hidden; text-overflow:ellipsis;">
        ${release.summary}
      </div>
    `;

    // Populate some default content to help the user
    postTitle.value = `BigQuery Update: ${release.title}`;
    
    // Clean a bit of HTML tags for the text placeholder
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = release.summary;
    const textContent = tempDiv.textContent || tempDiv.innerText || "";
    const cleanExcerpt = textContent.slice(0, 180).trim() + (textContent.length > 180 ? "..." : "");

    postContent.value = `Check out the latest BigQuery update: ${release.title}.\n\nHighlights:\n- ${cleanExcerpt}\n\nRead more details in the official Cloud Release Notes.`;

    // Show form
    postForm.style.display = "flex";
    
    // Switch to compose tab in case user was looking at the timeline
    tabCreate.click();
  }

  // Submit new Post
  postForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!selectedRelease) return;

    const payload = {
      title: postTitle.value,
      content: postContent.value,
      release_id: selectedRelease.id
    };

    try {
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();

      if (data.success) {
        // Reset and switch to posts feed tab
        postForm.reset();
        selectedRelease = null;
        postForm.style.display = "none";
        selectedReleasePreview.innerHTML = `<span style="color: var(--text-muted);">No release note selected.</span> Click on a release note from the feed on the left to start drafting a post.`;
        
        // Remove selection highlights
        document.querySelectorAll(".release-card").forEach(c => c.classList.remove("selected"));

        // Go to feed
        tabFeed.click();
      } else {
        alert("Failed to submit post: " + (data.error || "Unknown error"));
      }
    } catch (error) {
      console.error(error);
      alert("Error posting release update.");
    }
  });

  // Load Posts from Feed
  async function loadPosts() {
    postsFeedContainer.innerHTML = `<div class="empty-state">Loading published posts...</div>`;

    try {
      const response = await fetch("/api/posts");
      const data = await response.json();

      if (data.success && data.posts) {
        if (data.posts.length === 0) {
          postsFeedContainer.innerHTML = `<div class="empty-state">No updates posted yet. Select a release and share your first post!</div>`;
          return;
        }

        postsFeedContainer.innerHTML = "";
        data.posts.forEach(post => {
          const card = document.createElement("div");
          card.className = "post-card";
          
          card.innerHTML = `
            <div class="post-card-header">
              <span class="post-title">${escapeHtml(post.title)}</span>
              <span class="post-date">${post.created_at}</span>
            </div>
            <div class="post-content">${escapeHtml(post.content)}</div>
            <span class="post-badge">Linked Release Note</span>
          `;
          postsFeedContainer.appendChild(card);
        });
      }
    } catch (error) {
      console.error(error);
      postsFeedContainer.innerHTML = `<div class="empty-state" style="color: #ef4444;">Failed to load posts.</div>`;
    }
  }

  // Simple HTML Escaping helper
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // Event Listeners
  refreshBtn.addEventListener("click", fetchReleases);

  // Initial Boot
  fetchReleases();
});
