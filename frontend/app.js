const statusElement = document.querySelector("#api-status");

async function checkBackend() {
  try {
    const response = await fetch("http://127.0.0.1:8000/api/health");
    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}`);
    }

    const result = await response.json();
    statusElement.textContent = `Backend status: ${result.status}`;
  } catch (error) {
    statusElement.textContent = "Backend unavailable. Start the API and refresh.";
    console.error("Could not reach the backend:", error);
  }
}

checkBackend();
