# MOOMOV - AI-Powered Movie Recommendation Website

MOOMOV is a full-stack AI-powered movie recommendation website that suggests movies based on your mood. It uses Google's Gemini API to analyze moods and convert them to movie genres, then fetches relevant movies from TMDB API.

## Features

- 🎭 **Mood-Based Recommendations**: Enter your mood and get personalized movie suggestions
- 🤖 **AI-Powered**: Uses Google Gemini API to intelligently map moods to movie genres
- 🎬 **Rich Movie Data**: Displays movie titles, posters, overviews, and ratings from TMDB
- ⭐ **Favorites System**: Save your favorite movies to a personal collection
- 📜 **Search History**: Track all your mood searches with timestamps
- 💾 **SQLite Database**: Persistent storage for favorites and search history
- 🎨 **Modern UI**: Beautiful, responsive design with smooth animations

## Architecture

### Frontend
- Pure HTML, CSS, and JavaScript
- Communicates only with backend APIs (no direct external API calls)
- Responsive design for all screen sizes

### Backend
- Python Flask REST API
- Handles all external API communications
- SQLite database for data persistence

### API Flow
1. User enters mood → Frontend sends to Backend
2. Backend sends mood to Gemini API → Receives genres
3. Backend queries TMDB API with genres → Gets movies
4. Backend saves search to history database
5. Backend returns movies to Frontend
6. User can save favorites → Stored in SQLite database

## Prerequisites

Before you begin, ensure you have the following:

1. **Python 3.8 or higher** installed on your system
2. **Google Gemini API Key** - Get one from [Google AI Studio](https://makersuite.google.com/app/apikey)
3. **TMDB API Key** - Register and get your key from [TMDB](https://www.themoviedb.org/settings/api)

## Installation & Setup

### 1. Clone or Navigate to Project Directory

```bash
cd c:\Users\Admin\Desktop\movieweb
```

### 2. Create Virtual Environment (Recommended)

```bash
# Create virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Set Up Environment Variables

You need to set your API keys as environment variables:

#### On Windows (PowerShell):
```powershell
$env:GEMINI_API_KEY="your-gemini-api-key-here"
$env:TMDB_API_KEY="your-tmdb-api-key-here"
```

#### On Windows (Command Prompt):
```cmd
set GEMINI_API_KEY=your-gemini-api-key-here
set TMDB_API_KEY=your-tmdb-api-key-here
```

#### On macOS/Linux:
```bash
export GEMINI_API_KEY="your-gemini-api-key-here"
export TMDB_API_KEY="your-tmdb-api-key-here"
```

**Note**: Replace `your-gemini-api-key-here` and `your-tmdb-api-key-here` with your actual API keys.

### 5. Run the Application

```bash
python app.py
```

The server will start at `http://localhost:5000`

### 6. Access the Website

Open your web browser and navigate to:
```
http://localhost:5000
```

## Usage Guide

### Searching for Movies

1. Enter your current mood in the search box (e.g., "happy", "sad", "excited", "romantic")
2. Click "Find Movies" or press Enter
3. The AI will analyze your mood and suggest appropriate genres
4. Movies matching those genres will be displayed with their details

### Saving Favorites

1. Browse through the movie results
2. Click the "Save to Favourites" button on any movie you like
3. The movie will be added to your favorites collection
4. View your favorites by clicking the "Favourites" tab

### Viewing History

1. Click the "History" tab in the navigation
2. See all your previous mood searches with:
   - The mood you entered
   - The genres that were suggested
   - The timestamp of the search

### Managing Favorites

1. Go to the "Favourites" tab
2. Click "Remove" on any movie to delete it from your favorites

## Project Structure

```
movieweb/
│
├── app.py                  # Flask backend application
├── requirements.txt        # Python dependencies
├── movies.db              # SQLite database (created automatically)
├── README.md              # This file
│
└── static/                # Frontend files
    ├── index.html         # Main HTML page
    ├── style.css          # CSS styling
    └── script.js          # JavaScript frontend logic
```

## API Endpoints

### POST /api/search
- **Description**: Search for movies based on mood
- **Body**: `{ "mood": "happy" }`
- **Response**: 
  ```json
  {
    "mood": "happy",
    "genres": ["Comedy", "Animation"],
    "movies": [...]
  }
  ```

### POST /api/save
- **Description**: Save a movie to favorites
- **Body**: 
  ```json
  {
    "id": 12345,
    "title": "Movie Title",
    "poster": "poster_url",
    "overview": "Movie overview",
    "rating": 8.5
  }
  ```

### GET /api/favourites
- **Description**: Get all favorite movies
- **Response**: `{ "favourites": [...] }`

### DELETE /api/favourites/:movie_id
- **Description**: Remove a movie from favorites

### GET /api/history
- **Description**: Get search history
- **Response**: `{ "history": [...] }`

## Database Schema

### favourites table
- `id`: INTEGER PRIMARY KEY
- `movie_id`: INTEGER UNIQUE
- `title`: TEXT
- `poster_path`: TEXT
- `overview`: TEXT
- `rating`: REAL
- `added_at`: TIMESTAMP

### history table
- `id`: INTEGER PRIMARY KEY
- `mood`: TEXT
- `genres`: TEXT
- `searched_at`: TIMESTAMP

## Troubleshooting

### API Key Issues
- Make sure your API keys are set correctly in environment variables
- Verify your Gemini API key is active at [Google AI Studio](https://makersuite.google.com/)
- Verify your TMDB API key is active at [TMDB Settings](https://www.themoviedb.org/settings/api)

### Port Already in Use
If port 5000 is already in use, you can change it in `app.py`:
```python
app.run(debug=True, host='0.0.0.0', port=5001)  # Change port here
```

### CORS Errors
Make sure `flask-cors` is installed:
```bash
pip install flask-cors
```

### Database Errors
If you encounter database issues, delete `movies.db` and restart the application. It will be recreated automatically.

## Technologies Used

- **Backend**: Flask (Python)
- **Database**: SQLite3
- **AI**: Google Gemini API
- **Movie Data**: TMDB (The Movie Database) API
- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Styling**: Custom CSS with animations and responsive design

## Features in Detail

### AI Mood Analysis
The application uses Google's Gemini AI to intelligently map user moods to appropriate movie genres. For example:
- "Happy" → Comedy, Animation, Family
- "Sad" → Drama, Romance
- "Excited" → Action, Adventure, Thriller

### Movie Information
Each movie card displays:
- High-quality poster image
- Movie title
- Rating (out of 10)
- Plot overview
- Save to favorites option

### Persistent Storage
All favorites and search history are stored in a local SQLite database, so your data persists across sessions.

## Security Notes

- Never commit API keys to version control
- API keys are stored as environment variables
- All external API calls are handled server-side for security

## Future Enhancements

Potential features to add:
- User authentication and personal accounts
- Movie trailer integration
- Social sharing features
- Advanced filtering options
- Recommendation algorithm improvements
- Multiple language support

## License

This project is open source and available for personal and educational use.

## Support

For issues or questions:
1. Check the Troubleshooting section
2. Verify all API keys are correctly set
3. Ensure all dependencies are installed
4. Check Flask console for error messages

## Credits

- Movie data provided by [TMDB](https://www.themoviedb.org/)
- AI powered by [Google Gemini](https://deepmind.google/technologies/gemini/)

---

**Enjoy discovering movies with MOOMOV! 🎬🍿**
