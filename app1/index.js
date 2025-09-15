const socket = io("/", { path: "/real-time" });

// Elementos DOM
const screen1 = document.getElementById("screen1");
const playersCount = document.getElementById("players-count");
const gameStatus = document.getElementById("game-status");
const choiceStatus = document.getElementById("choice-status");
const resultSection = document.getElementById("result-section");
const choiceButtons = document.querySelectorAll(".choice-btn");

// Estado del juego
let gameState = {
  playerId: 1,
  playerChoice: null,
  gameReady: false,
  connectedPlayers: 0
};

// Mostrar pantalla inicial
screen1.style.display = "block";

// Event listeners para botones de elección
choiceButtons.forEach(button => {
  button.addEventListener("click", () => {
    if (!gameState.gameReady) return;
    
    const choice = button.dataset.choice;
    selectChoice(choice);
  });
});

function selectChoice(choice) {
  // Remover selección anterior
  choiceButtons.forEach(btn => btn.classList.remove("selected"));
  
  // Marcar nueva selección
  const selectedButton = document.querySelector(`[data-choice="${choice}"]`);
  selectedButton.classList.add("selected");
  
  gameState.playerChoice = choice;
  choiceStatus.textContent = `Has elegido: ${getChoiceEmoji(choice)}`;
  
  // Enviar elección al servidor
  socket.emit("player-choice", {
    playerId: gameState.playerId,
    choice: choice
  });
  
  gameStatus.textContent = "Esperando al otro jugador...";
}

function getChoiceEmoji(choice) {
  const emojis = {
    rock: "🪨 Piedra",
    paper: "📄 Papel", 
    scissors: "✂️ Tijeras"
  };
  return emojis[choice] || choice;
}

// Escuchar eventos del servidor
socket.on("connect", () => {
  console.log("Conectado al servidor como Jugador 1");
  // Identificarse como jugador 1
  socket.emit("identify-player", { playerId: 1 });
});

socket.on("players-update", (data) => {
  gameState.connectedPlayers = data.count;
  playersCount.textContent = `Jugadores conectados: ${data.count}/2`;
  
  if (data.count === 2) {
    gameState.gameReady = true;
    gameStatus.textContent = "¡Ambos jugadores conectados! Puedes hacer tu elección.";
  } else {
    gameState.gameReady = false;
    gameStatus.textContent = "Esperando a que se conecte el Jugador 2...";
    resetGame();
  }
});

socket.on("game-result", (data) => {
  displayResult(data);
});

socket.on("waiting-for-player", (data) => {
  if (data.waitingFor !== gameState.playerId) {
    gameStatus.textContent = "Tu elección fue enviada. Esperando al otro jugador...";
  }
});

function displayResult(result) {
  const { winner, player1Choice, player2Choice, message } = result;
  
  let resultClass = "";
  let resultMessage = "";
  
  if (winner === "draw") {
    resultClass = "draw";
    resultMessage = "¡Empate!";
  } else if (winner === 1) {
    resultClass = "win";
    resultMessage = "¡Ganaste!";
  } else {
    resultClass = "lose";
    resultMessage = "Perdiste";
  }
  
  resultSection.innerHTML = `
    <div class="result ${resultClass}">
      <h3>${resultMessage}</h3>
      <p>Tu elección: ${getChoiceEmoji(player1Choice)}</p>
      <p>Jugador 2: ${getChoiceEmoji(player2Choice)}</p>
      <p style="margin-top: 1rem; font-style: italic;">${message}</p>
    </div>
  `;
  
  resultSection.style.display = "block";
  
  // Reset después de 4 segundos
  setTimeout(() => {
    resetGame();
  }, 4000);
}

function resetGame() {
  gameState.playerChoice = null;
  choiceButtons.forEach(btn => btn.classList.remove("selected"));
  choiceStatus.textContent = "";
  resultSection.style.display = "none";
  
  if (gameState.gameReady) {
    gameStatus.textContent = "¡Ambos jugadores conectados! Puedes hacer tu elección.";
  }
}

socket.on("disconnect", () => {
  playersCount.textContent = "Desconectado";
  gameStatus.textContent = "Conexión perdida. Intentando reconectar...";
  gameState.gameReady = false;
});