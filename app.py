from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import sqlite3
import os
from datetime import datetime
import google.generativeai as genai
import requests
import json
import re
from dotenv import load_dotenv
from concurrent.futures import ThreadPoolExecutor, as_completed

# Load environment variables from .env file
load_dotenv()

app = Flask(__name__, static_folder='static', static_url_path='/static')
CORS(app)

# Configuration
GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', '')
TMDB_API_KEY = os.environ.get('TMDB_API_KEY', '')
TMDB_BASE_URL = 'https://api.themoviedb.org/3'

# Configure Gemini
genai.configure(api_key=GEMINI_API_KEY)

# Database setup
DATABASE = 'movies.db'

def init_db():
    """Initialize the SQLite database - minimal version for search only"""
    # No database needed for basic search functionality
    pass

def get_db_connection():
    """Get a database connection"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def get_genres_from_gemini(mood):
    """Use Gemini API to get movie genres based on mood"""
    try:
        # Use the Gemini Pro model (compatible with current API version)
        model = genai.GenerativeModel('gemini-pro')
        
        prompt = f"""You are a movie genre recommender. Based on the user's mood: "{mood}", suggest exactly 2-3 movie genres.
        
IMPORTANT: Respond with ONLY genre names separated by commas. No explanations, no extra text.
        
Available genres: Action, Adventure, Animation, Comedy, Crime, Documentary, Drama, Family, Fantasy, History, Horror, Music, Mystery, Romance, Science Fiction, Thriller, War, Western
        
Examples:
        - Mood: "happy" -> Comedy, Animation, Family
        - Mood: "sad" -> Drama, Romance
        - Mood: "scared" -> Horror, Thriller
        - Mood: "excited" -> Action, Adventure, Thriller
        - Mood: "romantic" -> Romance, Comedy
        - Mood: "relaxed" -> Animation, Family, Comedy
        
Now respond for mood: "{mood}"
Genres:"""
        
        response = model.generate_content(prompt)
        genres_text = response.text.strip()
        
        print(f"Gemini response for mood '{mood}': {genres_text}")
        
        # Clean up response - remove any extra text
        # Look for genre names in the response
        import re
        valid_genres = ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 
                       'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery', 
                       'Romance', 'Science Fiction', 'Thriller', 'War', 'Western']
        
        found_genres = []
        for genre in valid_genres:
            if genre.lower() in genres_text.lower():
                found_genres.append(genre)
        
        # If we found genres, return them
        if found_genres:
            print(f"Extracted genres: {found_genres[:3]}")
            return found_genres[:3]
        
        # Fallback: try splitting by comma
        genres = [g.strip() for g in genres_text.split(',')]
        genres = [g for g in genres if g][:3]
        print(f"Fallback extracted genres: {genres}")
        return genres if genres else ['Drama', 'Comedy']
        
    except Exception as e:
        print(f"Error calling Gemini API: {e}")
        # Smart fallback based on mood keywords
        mood_lower = mood.lower()
        if 'happy' in mood_lower or 'joy' in mood_lower:
            return ['Comedy', 'Animation', 'Family']
        elif 'sad' in mood_lower or 'depressed' in mood_lower:
            return ['Drama', 'Romance']
        elif 'scared' in mood_lower or 'fear' in mood_lower:
            return ['Horror', 'Thriller']
        elif 'excited' in mood_lower or 'energetic' in mood_lower:
            return ['Action', 'Adventure', 'Thriller']
        elif 'romantic' in mood_lower or 'love' in mood_lower:
            return ['Romance', 'Comedy']
        else:
            return ['Drama', 'Comedy']

def map_genre_to_tmdb_id(genre_name):
    """Map genre name to TMDB genre ID"""
    genre_mapping = {
        'action': 28,
        'adventure': 12,
        'animation': 16,
        'comedy': 35,
        'crime': 80,
        'documentary': 99,
        'drama': 18,
        'family': 10751,
        'fantasy': 14,
        'history': 36,
        'horror': 27,
        'music': 10402,
        'mystery': 9648,
        'romance': 10749,
        'science fiction': 878,
        'sci-fi': 878,
        'thriller': 53,
        'war': 10752,
        'western': 37
    }
    return genre_mapping.get(genre_name.lower(), None)

def get_movie_trailer(movie_id):
    """Get trailer key from TMDB API for a specific movie"""
    try:
        url = f"{TMDB_BASE_URL}/movie/{movie_id}/videos"
        params = {
            'api_key': TMDB_API_KEY,
            'language': 'en-US'
        }
        
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()
        data = response.json()
        
        videos = data.get('results', [])
        
        # Look for YouTube trailer
        for video in videos:
            if video.get('type') == 'Trailer' and video.get('site') == 'YouTube':
                return movie_id, video.get('key')
        
        # If no trailer, try to get any YouTube video
        for video in videos:
            if video.get('site') == 'YouTube':
                return movie_id, video.get('key')
        
        return movie_id, None
    except Exception as e:
        return movie_id, None

def fetch_trailers_batch(movie_ids):
    """Fetch trailers for multiple movies in parallel"""
    trailers_dict = {}
    
    with ThreadPoolExecutor(max_workers=5) as executor:
        future_to_movie = {executor.submit(get_movie_trailer, movie_id): movie_id for movie_id in movie_ids}
        
        for future in as_completed(future_to_movie, timeout=30):
            try:
                movie_id, trailer_key = future.result(timeout=15)
                trailers_dict[movie_id] = trailer_key
            except Exception as e:
                print(f"Trailer fetch error: {e}")
                pass
    
    return trailers_dict

def get_movies_from_tmdb(genres, language='en'):
    """Get movies from TMDB API based on genres and language"""
    try:
        import random
        
        genre_ids = []
        for genre in genres:
            genre_id = map_genre_to_tmdb_id(genre)
            if genre_id:
                genre_ids.append(str(genre_id))
        
        print(f"Genres: {genres} -> TMDB IDs: {genre_ids}, Language: {language}")
        
        if not genre_ids:
            genre_ids = ['18', '35']  # Default to Drama, Comedy
        
        # Map language codes
        language_map = {
            'english': 'en',
            'hindi': 'hi',
            'tamil': 'ta',
            'telugu': 'te',
            'spanish': 'es',
            'french': 'fr',
            'german': 'de',
            'japanese': 'ja',
            'korean': 'ko',
            'chinese': 'zh',
            'italian': 'it',
            'portuguese': 'pt',
            'russian': 'ru',
            'arabic': 'ar'
        }
        
        lang_code = language_map.get(language.lower(), 'en')
        
        movies = []
        url = f"{TMDB_BASE_URL}/discover/movie"
        
        # Strategy 1: Try with all genres and original language (no vote threshold)
        try:
            random_page = random.randint(1, 3)
            params = {
                'api_key': TMDB_API_KEY,
                'with_genres': ','.join(genre_ids),
                'with_original_language': lang_code,
                'sort_by': 'popularity.desc',
                'page': random_page,
                'language': 'en-US'
            }
            
            response = requests.get(url, params=params, timeout=15)
            response.raise_for_status()
            data = response.json()
            movies = data.get('results', [])
            print(f"Strategy 1 all genres (page {random_page}): Found {len(movies)} movies for {lang_code}")
        except Exception as e:
            print(f"Strategy 1 error: {e}")
        
        # Strategy 2: If not enough, search multiple pages with all genres
        if len(movies) < 8:
            try:
                existing_ids = {m['id'] for m in movies}
                for page_num in [1, 2, 3, 4]:
                    params = {
                        'api_key': TMDB_API_KEY,
                        'with_genres': ','.join(genre_ids),
                        'with_original_language': lang_code,
                        'sort_by': 'popularity.desc',
                        'page': page_num,
                        'language': 'en-US'
                    }
                    
                    response = requests.get(url, params=params, timeout=15)
                    response.raise_for_status()
                    data = response.json()
                    strategy2_movies = data.get('results', [])
                    
                    for movie in strategy2_movies:
                        if movie['id'] not in existing_ids:
                            movies.append(movie)
                            existing_ids.add(movie['id'])
                            if len(movies) >= 12:
                                break
                    
                    if len(movies) >= 12:
                        break
                
                print(f"Strategy 2 multi-page: Total {len(movies)} movies")
            except Exception as e:
                print(f"Strategy 2 error: {e}")
        
        # Strategy 3: Try with just the first genre (more likely to have results)
        if len(movies) < 8:
            try:
                first_genre = genre_ids[0]
                existing_ids = {m['id'] for m in movies}
                
                for page_num in [1, 2, 3, 4, 5, 6, 7, 8]:
                    params = {
                        'api_key': TMDB_API_KEY,
                        'with_genres': first_genre,
                        'with_original_language': lang_code,
                        'sort_by': 'popularity.desc',
                        'page': page_num,
                        'language': 'en-US'
                    }
                    
                    response = requests.get(url, params=params, timeout=15)
                    response.raise_for_status()
                    data = response.json()
                    strategy3_movies = data.get('results', [])
                    
                    for movie in strategy3_movies:
                        if movie['id'] not in existing_ids and movie.get('original_language') == lang_code:
                            movies.append(movie)
                            existing_ids.add(movie['id'])
                            if len(movies) >= 12:
                                break
                    
                    if len(movies) >= 12:
                        break
                
                print(f"Strategy 3 first genre: Total {len(movies)} movies")
            except Exception as e:
                print(f"Strategy 3 error: {e}")
        
        # Strategy 4: Discover movies by language only (no genre restriction)
        if len(movies) < 8:
            try:
                print(f"Strategy 4: Discover movies in {lang_code} without genre")
                existing_ids = {m['id'] for m in movies}
                
                for page_num in [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]:
                    params = {
                        'api_key': TMDB_API_KEY,
                        'with_original_language': lang_code,
                        'sort_by': 'popularity.desc',
                        'page': page_num,
                        'language': 'en-US'
                    }
                    
                    response = requests.get(url, params=params, timeout=15)
                    response.raise_for_status()
                    data = response.json()
                    all_movies = data.get('results', [])
                    
                    for movie in all_movies:
                        if movie['id'] not in existing_ids and movie.get('original_language') == lang_code:
                            movies.append(movie)
                            existing_ids.add(movie['id'])
                            if len(movies) >= 12:
                                break
                    
                    if len(movies) >= 12:
                        break
                
                print(f"Strategy 4: Total {len(movies)} movies")
            except Exception as e:
                print(f"Strategy 4 error: {e}")
        
        # Strategy 5: Try top_rated movies in this language
        if len(movies) < 8:
            try:
                print(f"Strategy 5: Top rated movies in {lang_code}")
                top_rated_url = f"{TMDB_BASE_URL}/movie/top_rated"
                existing_ids = {m['id'] for m in movies}
                
                for page_num in [1, 2, 3, 4, 5]:
                    params = {
                        'api_key': TMDB_API_KEY,
                        'page': page_num,
                        'language': 'en-US'
                    }
                    
                    response = requests.get(top_rated_url, params=params, timeout=15)
                    response.raise_for_status()
                    data = response.json()
                    top_movies = data.get('results', [])
                    
                    for movie in top_movies:
                        if movie['id'] not in existing_ids and movie.get('original_language') == lang_code:
                            movies.append(movie)
                            existing_ids.add(movie['id'])
                            if len(movies) >= 12:
                                break
                    
                    if len(movies) >= 12:
                        break
                
                print(f"Strategy 5: Total {len(movies)} movies")
            except Exception as e:
                print(f"Strategy 5 error: {e}")
        
        # Strategy 6: Last resort - popular movies in the language
        if len(movies) < 1:
            try:
                print(f"Strategy 6: Popular movies in {lang_code}")
                popular_url = f"{TMDB_BASE_URL}/movie/popular"
                existing_ids = {m['id'] for m in movies}
                
                for page_num in [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]:
                    params = {
                        'api_key': TMDB_API_KEY,
                        'page': page_num,
                        'language': 'en-US'
                    }
                    
                    response = requests.get(popular_url, params=params, timeout=15)
                    response.raise_for_status()
                    data = response.json()
                    popular_movies = data.get('results', [])
                    
                    for movie in popular_movies:
                        if movie['id'] not in existing_ids and movie.get('original_language') == lang_code:
                            movies.append(movie)
                            existing_ids.add(movie['id'])
                            if len(movies) >= 12:
                                break
                    
                    if len(movies) >= 12:
                        break
                
                print(f"Strategy 6: Total {len(movies)} movies")
            except Exception as e:
                print(f"Strategy 6 error: {e}")
        
        print(f"Final: Processing {len(movies)} movies for language {lang_code}")
        
        # Limit to 12 movies
        movies = movies[:12]
        
        # Get all movie IDs
        movie_ids = [movie.get('id') for movie in movies]
        
        # Fetch all trailers in parallel (much faster!)
        trailers_dict = fetch_trailers_batch(movie_ids)
        
        # Build result with trailers
        result_movies = []
        for movie in movies:
            movie_id = movie.get('id')
            original_lang = movie.get('original_language', '')
            
            result_movies.append({
                'id': movie_id,
                'title': movie.get('title'),
                'poster': f"https://image.tmdb.org/t/p/w500{movie.get('poster_path')}" if movie.get('poster_path') else None,
                'overview': movie.get('overview'),
                'rating': movie.get('vote_average'),
                'language': language.title(),
                'original_language': original_lang,
                'trailer': trailers_dict.get(movie_id),
                'is_exact_language': original_lang == lang_code
            })
        
        return result_movies
        
        return result_movies
    except Exception as e:
        print(f"Error calling TMDB API: {e}")
        return []

@app.route('/')
def index():
    """Serve the main HTML page"""
    return send_from_directory('static', 'index.html')

@app.route('/api/search', methods=['POST'])
def search_movies():
    """Search movies based on mood and language"""
    try:
        data = request.json
        mood = data.get('mood', '').strip()
        language = data.get('language', 'english').strip()
        
        if not mood:
            return jsonify({'error': 'Mood is required'}), 400
        
        # Get genres from Gemini
        genres = get_genres_from_gemini(mood)
        
        # Get movies from TMDB with language filter
        movies = get_movies_from_tmdb(genres, language)
        
        # No history saving in minimal version
        
        return jsonify({
            'mood': mood,
            'genres': genres,
            'language': language,
            'movies': movies
        })
    except Exception as e:
        print(f"Error in search_movies: {e}")
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    init_db()
    print("Starting MOOMOV Minimal Search server...")
    print("This is a minimal version with core search functionality only")
    print("Make sure to set GEMINI_API_KEY and TMDB_API_KEY environment variables")
    app.run(debug=True, host='0.0.0.0', port=5000)
