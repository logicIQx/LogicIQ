# Logic.IQ frontend

React app for the Logic.IQ dashboard. See the repository root README for setup.

```bash
cp .env.example .env
yarn install
yarn start
```

The development server runs at [http://localhost:3000](http://localhost:3000). Set `REACT_APP_BACKEND_URL` to the FastAPI origin, which defaults to `http://localhost:8000` if the variable is missing.
