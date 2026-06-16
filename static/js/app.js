document.addEventListener("DOMContentLoaded", () => {
    // DOM Elements
    const refreshBtn = document.getElementById("refresh-btn");
    const refreshIcon = document.getElementById("refresh-icon");
    const retryBtn = document.getElementById("retry-btn");
    const updateCount = document.getElementById("update-count");
    const loadingContainer = document.getElementById("loading-container");
    const errorContainer = document.getElementById("error-container");
    const errorMessage = document.getElementById("error-message");
    const feedList = document.getElementById("feed-list");
    
    // Inspector elements
    const inspectorPlaceholder = document.getElementById("inspector-placeholder");
    const inspectorContent = document.getElementById("inspector-content");
    const detailDate = document.getElementById("detail-date");
    const detailLink = document.getElementById("detail-link");
    const detailTitle = document.getElementById("detail-title");
    const detailHtml = document.getElementById("detail-html-content");
    
    // Composer elements
    const tweetTextarea = document.getElementById("tweet-textarea");
    const charCounter = document.getElementById("char-counter");
    const tweetBtn = document.getElementById("tweet-btn");

    let releases = [];
    let selectedReleaseId = null;

    // Fetch releases from local API
    async function fetchReleases() {
        setLoadingState(true);
        try {
            const response = await fetch("/api/releases");
            if (!response.ok) {
                throw new Error(`Server returned status: ${response.status}`);
            }
            const data = await response.json();
            if (data.success) {
                releases = data.releases;
                renderFeed();
                if (releases.length > 0) {
                    selectRelease(releases[0].id);
                } else {
                    resetInspector();
                }
            } else {
                showError(data.error || "Failed to fetch release notes.");
            }
        } catch (error) {
            console.error("Fetch Error:", error);
            showError("Network or server error occurred. Please verify your connection.");
        } finally {
            setLoadingState(false);
        }
    }

    // Set UI Loading State
    function setLoadingState(isLoading) {
        if (isLoading) {
            loadingContainer.classList.remove("hidden");
            errorContainer.classList.add("hidden");
            feedList.classList.add("hidden");
            refreshIcon.classList.add("spinning");
            refreshBtn.disabled = true;
        } else {
            loadingContainer.classList.add("hidden");
            refreshIcon.classList.remove("spinning");
            refreshBtn.disabled = false;
        }
    }

    // Show Error State
    function showError(message) {
        errorMessage.textContent = message;
        errorContainer.classList.remove("hidden");
        feedList.classList.add("hidden");
        updateCount.textContent = "0 Updates";
        resetInspector();
    }

    // Reset Inspector to empty/placeholder state
    function resetInspector() {
        inspectorPlaceholder.classList.remove("hidden");
        inspectorContent.classList.add("hidden");
        selectedReleaseId = null;
    }

    // Render cards list in feed
    function renderFeed() {
        feedList.innerHTML = "";
        errorContainer.classList.add("hidden");
        feedList.classList.remove("hidden");
        
        updateCount.textContent = `${releases.length} Update${releases.length !== 1 ? 's' : ''}`;

        releases.forEach(release => {
            const card = document.createElement("div");
            card.className = `note-card ${selectedReleaseId === release.id ? 'active' : ''}`;
            card.dataset.id = release.id;
            
            // Clean plain text representation for the list card snippet
            const tempDiv = document.createElement("div");
            tempDiv.innerHTML = release.content;
            const textExcerpt = tempDiv.textContent || tempDiv.innerText || "";
            
            card.innerHTML = `
                <div class="note-card-header">
                    <span>BigQuery</span>
                    <span>${release.date}</span>
                </div>
                <div class="note-card-title">${escapeHtml(release.title)}</div>
                <div class="note-card-excerpt">${escapeHtml(textExcerpt)}</div>
            `;

            card.addEventListener("click", () => selectRelease(release.id));
            feedList.appendChild(card);
        });
    }

    // Select specific release note
    function selectRelease(id) {
        selectedReleaseId = id;
        
        // Update active class in list
        document.querySelectorAll(".note-card").forEach(card => {
            if (card.dataset.id === id) {
                card.classList.add("active");
            } else {
                card.classList.remove("active");
            }
        });

        // Find the actual release object
        const release = releases.find(r => r.id === id);
        if (!release) return;

        // Show contents
        inspectorPlaceholder.classList.add("hidden");
        inspectorContent.classList.remove("hidden");

        detailDate.textContent = release.date;
        detailTitle.textContent = release.title;
        detailHtml.innerHTML = release.content;
        
        if (release.link) {
            detailLink.href = release.link;
            detailLink.classList.remove("hidden");
        } else {
            detailLink.classList.add("hidden");
        }

        // Initialize Tweet Composer text
        // Format: "BigQuery Update: [Title] [Link]"
        const tweetPrefix = `BigQuery Update: ${release.title}`;
        const tweetSuffix = release.link ? ` ${release.link}` : "";
        
        // Ensure character limits are taken into account
        let defaultTweet = tweetPrefix;
        if (defaultTweet.length + tweetSuffix.length > 270) {
            // Cut the title down to fit
            const maxTitleLen = 270 - "BigQuery Update: ...".length - tweetSuffix.length;
            defaultTweet = `BigQuery Update: ${release.title.substring(0, maxTitleLen)}...`;
        }
        defaultTweet += tweetSuffix;
        
        tweetTextarea.value = defaultTweet;
        updateCharCount();
    }

    // Update Tweet Composer Character Counter
    function updateCharCount() {
        const count = tweetTextarea.value.length;
        charCounter.textContent = `${count}/280`;

        // Style helper classes based on length
        charCounter.className = "char-counter";
        if (count > 280) {
            charCounter.classList.add("danger");
            tweetBtn.disabled = true;
        } else if (count > 250) {
            charCounter.classList.add("warning");
            tweetBtn.disabled = false;
        } else {
            tweetBtn.disabled = false;
        }
    }

    // Share Tweet using Twitter Web Intent
    function shareTweet() {
        const text = tweetTextarea.value;
        if (text.length === 0 || text.length > 280) return;
        
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, "_blank", "width=600,height=400,resizable=yes");
    }

    // Helper: Escape HTML to avoid XSS issues from standard fields
    function escapeHtml(text) {
        if (!text) return "";
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // Event Listeners
    refreshBtn.addEventListener("click", fetchReleases);
    if (retryBtn) {
        retryBtn.addEventListener("click", fetchReleases);
    }
    tweetTextarea.addEventListener("input", updateCharCount);
    tweetBtn.addEventListener("click", shareTweet);

    // Initial load
    fetchReleases();
});
