// API Base URL
const API_BASE_URL = 'http://localhost:5000/api';

// State management
let currentMovies = [];
let favouriteMovieIds = new Set();
let currentMood = '';  // Store the mood for language selection

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    // Add enter key support for mood input
    const moodInput = document.getElementById('mood-input');
    moodInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            submitMood();
        }
    });
    
    // Load favourites on startup
    loadFavourites();
    
    // Initialize scroll animations
    initScrollAnimations();
    
    // Trailer modal close button
    const closeBtn = document.querySelector('.trailer-close');
    if (closeBtn) {
        closeBtn.onclick = closeTrailer;
    }
    
    // Close modal when clicking outside
    const modal = document.getElementById('trailer-modal');
    if (modal) {
        modal.onclick = function(event) {
            if (event.target === modal) {
                closeTrailer();
            }
        };
    }
    
    // Close modal with Escape key
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') {
            closeTrailer();
        }
    });
});

// Initialize scroll-triggered animations
function initScrollAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    // Observe elements when they're added to the page
    const observeElements = () => {
        document.querySelectorAll('.movie-card, .history-item, .language-btn').forEach(el => {
            if (!el.dataset.observed) {
                observer.observe(el);
                el.dataset.observed = 'true';
            }
        });
    };

    // Initial observation
    observeElements();
    
    // Re-observe when new content is added
    const contentObserver = new MutationObserver(observeElements);
    contentObserver.observe(document.body, { childList: true, subtree: true });
}

// Show notification
function showNotification(message, isError = false) {
    const notification = document.getElementById('notification');
    notification.textContent = message;
    notification.classList.toggle('error', isError);
    notification.classList.add('show');
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

// Section navigation
function showSection(sectionName) {
    // Hide all sections
    const sections = document.querySelectorAll('.section');
    sections.forEach(section => section.classList.remove('active'));
    
    // Show selected section
    const targetSection = document.getElementById(`${sectionName}-section`);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Reset search section view if navigating back to search
    if (sectionName === 'search') {
        document.querySelector('.search-container').style.display = 'flex';
        document.getElementById('language-selection').style.display = 'none';
        document.getElementById('results-container').style.display = 'none';
        currentMood = '';
    }
    
    // Load data for specific sections
    if (sectionName === 'favourites') {
        loadFavourites();
    } else if (sectionName === 'history') {
        loadHistory();
    }
}

// Submit mood and show language selection
function submitMood() {
    const moodInput = document.getElementById('mood-input');
    const mood = moodInput.value.trim();
    
    if (!mood) {
        showNotification('Please enter your mood', true);
        return;
    }
    
    // Store mood for later use
    currentMood = mood;
    
    // Hide search container and show language selection
    document.querySelector('.search-container').style.display = 'none';
    document.getElementById('language-selection').style.display = 'block';
    document.getElementById('results-container').style.display = 'none';
    
    // Scroll to language selection
    document.getElementById('language-selection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Select language and search movies
async function selectLanguage(language) {
    const searchBtn = document.getElementById('search-btn');
    const btnText = searchBtn.querySelector('.btn-text');
    const loader = searchBtn.querySelector('.loader');
    
    // Show loading state
    searchBtn.disabled = true;
    btnText.style.display = 'none';
    loader.style.display = 'inline-block';
    
    try {
        const response = await fetch(`${API_BASE_URL}/search`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ 
                mood: currentMood,
                language: language
            })
        });
        
        if (!response.ok) {
            throw new Error('Failed to search movies');
        }
        
        const data = await response.json();
        
        // Display results
        displaySearchResults(data);
        
        // Hide language selection
        document.getElementById('language-selection').style.display = 'none';
        
        showNotification(`Movies found in ${language.charAt(0).toUpperCase() + language.slice(1)}!`);
    } catch (error) {
        console.error('Error searching movies:', error);
        showNotification('Failed to search movies. Please try again.', true);
        
        // Show search container again
        document.querySelector('.search-container').style.display = 'flex';
        document.getElementById('language-selection').style.display = 'none';
    } finally {
        // Reset button state
        searchBtn.disabled = false;
        btnText.style.display = 'inline';
        loader.style.display = 'none';
    }
}

// Search movies based on mood (kept for compatibility)
async function searchMovies() {
    submitMood();
}

// Display search results
function displaySearchResults(data) {
    const resultsContainer = document.getElementById('results-container');
    const genresDisplay = document.getElementById('genres-display');
    const languageDisplay = document.getElementById('language-display');
    const moviesGrid = document.getElementById('movies-grid');
    
    // Show results container
    resultsContainer.style.display = 'block';
    
    // Display genres
    genresDisplay.textContent = data.genres.join(', ');
    
    // Display language
    if (languageDisplay && data.language) {
        languageDisplay.textContent = data.language;
    }
    
    // Clear previous movies
    moviesGrid.innerHTML = '';
    
    // Store current movies
    currentMovies = data.movies;
    
    // Create movie cards
    if (data.movies.length === 0) {
        moviesGrid.innerHTML = '<p class="empty-message">No movies found for this mood and language combination. Try a different language!</p>';
        return;
    }
    
    data.movies.forEach((movie, index) => {
        const movieCard = createMovieCard(movie, false);
        const cardElement = movieCard.querySelector('.movie-card');
        
        // Add staggered animation delay
        cardElement.style.animationDelay = `${index * 0.1}s`;
        
        moviesGrid.appendChild(movieCard);
    });
    
    // Clear mood input
    document.getElementById('mood-input').value = '';
    
    // Smooth scroll to results with offset
    setTimeout(() => {
        resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
}

// Create a movie card element
function createMovieCard(movie, isFavourite = false) {
    const template = document.getElementById('movie-card-template');
    const card = template.content.cloneNode(true);
    
    // Set movie poster
    const poster = card.querySelector('.movie-poster img');
    if (movie.poster) {
        poster.src = movie.poster;
        poster.alt = movie.title;
    } else {
        poster.src = 'https://via.placeholder.com/500x750?text=No+Poster';
        poster.alt = 'No poster available';
    }
    
    // Add loading effect to images
    poster.style.opacity = '0';
    poster.style.transition = 'opacity 0.5s ease';
    poster.onload = function() {
        this.style.opacity = '1';
    };
    
    // Set movie info
    card.querySelector('.movie-title').textContent = movie.title;
    card.querySelector('.rating-value').textContent = movie.rating ? movie.rating.toFixed(1) : 'N/A';
    card.querySelector('.movie-overview').textContent = movie.overview || 'No overview available.';
    
    // Set up trailer button
    const trailerBtn = card.querySelector('.trailer-btn');
    if (movie.trailer) {
        trailerBtn.onclick = () => openTrailer(movie.trailer, movie.title);
    } else {
        trailerBtn.disabled = true;
        trailerBtn.textContent = '🎬 No Trailer';
        trailerBtn.style.opacity = '0.5';
        trailerBtn.style.cursor = 'not-allowed';
    }
    
    // Set up save/remove button
    const actionBtn = card.querySelector('.save-btn');
    
    if (isFavourite) {
        actionBtn.textContent = '🗑️ Remove';
        actionBtn.classList.remove('save-btn');
        actionBtn.classList.add('remove-btn');
        actionBtn.onclick = () => removeFavourite(movie.id);
        // Remove trailer button for favourites to keep it simple
        if (trailerBtn.parentElement) {
            trailerBtn.remove();
        }
    } else {
        // Check if already in favourites
        if (favouriteMovieIds.has(movie.id)) {
            actionBtn.classList.add('saved');
            actionBtn.innerHTML = '<span class="heart">♥</span> Saved';
            actionBtn.disabled = true;
        } else {
            actionBtn.onclick = () => saveFavourite(movie);
        }
    }
    
    return card;
}

// Open trailer in modal
function openTrailer(trailerKey, movieTitle) {
    const modal = document.getElementById('trailer-modal');
    const iframe = document.getElementById('trailer-iframe');
    
    // Set YouTube embed URL
    iframe.src = `https://www.youtube.com/embed/${trailerKey}?autoplay=1`;
    
    // Show modal
    modal.style.display = 'flex';
    
    // Prevent body scrolling
    document.body.style.overflow = 'hidden';
}

// Close trailer modal
function closeTrailer() {
    const modal = document.getElementById('trailer-modal');
    const iframe = document.getElementById('trailer-iframe');
    
    // Stop video
    iframe.src = '';
    
    // Hide modal
    modal.style.display = 'none';
    
    // Restore body scrolling
    document.body.style.overflow = 'auto';
}

// Set up trailer modal close handlers
document.addEventListener('DOMContentLoaded', function() {
    // Existing code...
    const moodInput = document.getElementById('mood-input');
    moodInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            submitMood();
        }
    });
    
    loadFavourites();
    initScrollAnimations();
    
    // Trailer modal close button
    const closeBtn = document.querySelector('.trailer-close');
    if (closeBtn) {
        closeBtn.onclick = closeTrailer;
    }
    
    // Close modal when clicking outside
    const modal = document.getElementById('trailer-modal');
    if (modal) {
        modal.onclick = function(event) {
            if (event.target === modal) {
                closeTrailer();
            }
        };
    }
    
    // Close modal with Escape key
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') {
            closeTrailer();
        }
    });
});

// Open trailer in modal
function openTrailer(trailerKey, movieTitle) {
    const modal = document.getElementById('trailer-modal');
    const iframe = document.getElementById('trailer-iframe');
    
    // Set YouTube embed URL
    iframe.src = `https://www.youtube.com/embed/${trailerKey}?autoplay=1`;
    
    // Show modal
    modal.style.display = 'flex';
    
    // Prevent body scrolling
    document.body.style.overflow = 'hidden';
}

// Close trailer modal
function closeTrailer() {
    const modal = document.getElementById('trailer-modal');
    const iframe = document.getElementById('trailer-iframe');
    
    // Stop video
    iframe.src = '';
    
    // Hide modal
    modal.style.display = 'none';
    
    // Restore body scrolling
    document.body.style.overflow = 'auto';
}

// Save movie to favourites
async function saveFavourite(movie) {
    try {
        const response = await fetch(`${API_BASE_URL}/save`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                id: movie.id,
                title: movie.title,
                poster: movie.poster,
                overview: movie.overview,
                rating: movie.rating
            })
        });
        
        if (!response.ok) {
            throw new Error('Failed to save movie');
        }
        
        const data = await response.json();
        
        // Add to favourites set
        favouriteMovieIds.add(movie.id);
        
        // Update all save buttons for this movie
        updateSaveButtons(movie.id);
        
        showNotification(data.message);
    } catch (error) {
        console.error('Error saving movie:', error);
        showNotification('Failed to save movie', true);
    }
}

// Update save buttons for a specific movie
function updateSaveButtons(movieId) {
    const moviesGrid = document.getElementById('movies-grid');
    const cards = moviesGrid.querySelectorAll('.movie-card');
    
    cards.forEach((card, index) => {
        if (currentMovies[index] && currentMovies[index].id === movieId) {
            const saveBtn = card.querySelector('.save-btn');
            if (saveBtn) {
                saveBtn.classList.add('saved');
                saveBtn.innerHTML = '<span class="heart">♥</span> Saved';
                saveBtn.disabled = true;
            }
        }
    });
}

// Load favourites
async function loadFavourites() {
    try {
        const response = await fetch(`${API_BASE_URL}/favourites`);
        
        if (!response.ok) {
            throw new Error('Failed to load favourites');
        }
        
        const data = await response.json();
        
        // Update favourites set
        favouriteMovieIds.clear();
        data.favourites.forEach(movie => favouriteMovieIds.add(movie.id));
        
        // Display favourites
        displayFavourites(data.favourites);
    } catch (error) {
        console.error('Error loading favourites:', error);
        showNotification('Failed to load favourites', true);
    }
}

// Display favourites
function displayFavourites(favourites) {
    const favouritesGrid = document.getElementById('favourites-grid');
    const noFavourites = document.getElementById('no-favourites');
    
    favouritesGrid.innerHTML = '';
    
    if (favourites.length === 0) {
        noFavourites.style.display = 'block';
        return;
    }
    
    noFavourites.style.display = 'none';
    
    favourites.forEach((movie, index) => {
        const movieCard = createMovieCard(movie, true);
        const cardElement = movieCard.querySelector('.movie-card');
        
        // Add staggered animation delay
        cardElement.style.animationDelay = `${index * 0.1}s`;
        
        favouritesGrid.appendChild(movieCard);
    });
}

// Remove movie from favourites
async function removeFavourite(movieId) {
    try {
        const response = await fetch(`${API_BASE_URL}/favourites/${movieId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error('Failed to remove movie');
        }
        
        // Remove from favourites set
        favouriteMovieIds.delete(movieId);
        
        // Reload favourites
        loadFavourites();
        
        showNotification('Movie removed from favourites');
    } catch (error) {
        console.error('Error removing movie:', error);
        showNotification('Failed to remove movie', true);
    }
}

// Load search history
async function loadHistory() {
    try {
        const response = await fetch(`${API_BASE_URL}/history`);
        
        if (!response.ok) {
            throw new Error('Failed to load history');
        }
        
        const data = await response.json();
        
        // Display history
        displayHistory(data.history);
    } catch (error) {
        console.error('Error loading history:', error);
        showNotification('Failed to load history', true);
    }
}

// Display search history
function displayHistory(history) {
    const historyList = document.getElementById('history-list');
    const noHistory = document.getElementById('no-history');
    
    historyList.innerHTML = '';
    
    if (history.length === 0) {
        noHistory.style.display = 'block';
        return;
    }
    
    noHistory.style.display = 'none';
    
    history.forEach(item => {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        
        const date = new Date(item.searched_at);
        const formattedDate = date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        historyItem.innerHTML = `
            <div class="history-mood">Mood: ${item.mood}</div>
            <div class="history-genres">Genres: ${item.genres}</div>
            <div class="history-date">${formattedDate}</div>
        `;
        
        historyList.appendChild(historyItem);
    });
}
