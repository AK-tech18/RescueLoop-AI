# RescueLoop AI
A food rescue coordination prototype for fictional recipients. LangGraph conditionally executes safety, matching, OR-Tools allocation and Groq summary nodes. Rejection triggers a new plan. The LLM currently summarizes rather than selecting tools; no real dispatch, persistent database, road routing or independent monitoring is implemented. All recipients are fictional. Travel times are estimates assuming independent trips at 20 km/h plus 10 minutes. Human verification is simulated, not certification.

## Windows setup (two CMD windows)
Backend, from project root:
```cmd
cd backend
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
notepad .env
python -m uvicorn main:app --reload
```
Set your existing Groq key in .env. Frontend, from project root:
```cmd
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. Check simulated human verification, generate 300-meal plan, reject B, inspect revised plan and logs. Try short deadlines or multiple rejections.

## Deployment
Render Python web service: root backend, build `pip install -r requirements.txt`, start `uvicorn main:app --host 0.0.0.0 --port $PORT`. Set GROQ_API_KEY, GROQ_MODEL, CORS_ORIGINS to frontend origin. Vercel: root frontend, Vite preset, VITE_API_URL to Render HTTPS URL. Verify both URLs publicly. Never commit .env.

## Tests
From backend: `python -m pytest`. Frontend: `npm run build`.
