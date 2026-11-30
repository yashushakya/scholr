@echo off
rem Start the API on 4000 and the React app on 3000 (the preview tool sets PORT globally)
cd /d "%~dp0..\.."
set BROWSER=none
npx concurrently -n client,server "set PORT=3000&& npm start" "set PORT=4000&& cd server && npm run dev"
