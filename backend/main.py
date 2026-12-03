from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def read_root():
    return {"message": "API Pacte sillon opérationnelle"}

print("Hello")