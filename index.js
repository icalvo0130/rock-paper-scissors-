const express = require("express");
const path = require("path");
const { Server } = require("socket.io");
const { createServer } = require("http");

const app = express();

const httpServer = createServer(app);

const io = new Server(httpServer, {
  path: "/real-time",
  cors: {
    origin: "*",
  },
});

app.use(express.json());
app.use("/app1", express.static(path.join(__dirname, "app1")));
app.use("/app2", express.static(path.join(__dirname, "app2")));

// Estado del juego mejorado
let gameState = {
  player1: null,  // socket.id del jugador 1
  player2: null,  // socket.id del jugador 2
  currentRound: {
    player1Choice: null,
    player2Choice: null,
  }
};

let users = [
  {
    id: 1,
    name: "John Doe",
  },
];

app.get("/users", (req, res) => {
  res.send(users);
});

app.post("/users", (req, res) => {
  const { id, name } = req.body;
  users.push({ id, name });
  res.send(users);
});

// Lógica del juego de piedra, papel, tijeras
function determineWinner(player1Choice, player2Choice) {
  if (player1Choice === player2Choice) {
    return {
      winner: "draw",
      message: "¡Es un empate!"
    };
  }
  
  const winConditions = {
    rock: "scissors",     // Piedra vence tijeras
    paper: "rock",        // Papel vence papel
    scissors: "paper"     // Tijeras vence papel
  };
  
  if (winConditions[player1Choice] === player2Choice) {
    return {
      winner: 1,
      message: `¡${getChoiceName(player1Choice)} vence a ${getChoiceName(player2Choice)}!`
    };
  } else {
    return {
      winner: 2,
      message: `¡${getChoiceName(player2Choice)} vence a ${getChoiceName(player1Choice)}!`
    };
  }
}

function getChoiceName(choice) {
  const names = {
    rock: "Piedra",
    paper: "Papel",
    scissors: "Tijeras"
  };
  return names[choice] || choice;
}

function resetRound() {
  gameState.currentRound = {
    player1Choice: null,
    player2Choice: null,
  };
}

function getConnectedPlayersCount() {
  let count = 0;
  if (gameState.player1) count++;
  if (gameState.player2) count++;
  return count;
}

// Eventos de Socket.IO
io.on("connection", (socket) => {
  console.log(`Cliente conectado: ${socket.id}`);
  
  // Escuchar identificación del jugador
  socket.on("identify-player", (data) => {
    const { playerId } = data;
    
    if (playerId === 1) {
      gameState.player1 = socket.id;
      console.log(`Jugador 1 identificado: ${socket.id}`);
    } else if (playerId === 2) {
      gameState.player2 = socket.id;
      console.log(`Jugador 2 identificado: ${socket.id}`);
    }
    
    // Notificar a todos sobre la actualización
    const connectedCount = getConnectedPlayersCount();
    io.emit("players-update", {
      count: connectedCount
    });
    
    console.log(`Jugadores conectados: ${connectedCount}/2`);
  });
  
  // Manejar elección del jugador
  socket.on("player-choice", (data) => {
    const { playerId, choice } = data;
    
    console.log(`Jugador ${playerId} eligió: ${choice}`);
    
    // Verificar que el socket corresponda al jugador correcto
    if ((playerId === 1 && gameState.player1 === socket.id) ||
        (playerId === 2 && gameState.player2 === socket.id)) {
      
      // Guardar la elección
      if (playerId === 1) {
        gameState.currentRound.player1Choice = choice;
      } else if (playerId === 2) {
        gameState.currentRound.player2Choice = choice;
      }
      
      // Verificar si ambos jugadores han elegido
      if (gameState.currentRound.player1Choice && gameState.currentRound.player2Choice) {
        // Ambos jugadores han elegido, determinar ganador
        const result = determineWinner(
          gameState.currentRound.player1Choice,
          gameState.currentRound.player2Choice
        );
        
        // Enviar resultado a todos los clientes
        const gameResult = {
          winner: result.winner,
          player1Choice: gameState.currentRound.player1Choice,
          player2Choice: gameState.currentRound.player2Choice,
          message: result.message
        };
        
        console.log("Resultado del juego:", gameResult);
        io.emit("game-result", gameResult);
        
        // Reset para la siguiente ronda después de un delay
        setTimeout(() => {
          resetRound();
        }, 4000);
        
      } else {
        // Solo un jugador ha elegido, notificar que estamos esperando
        const waitingForPlayer = gameState.currentRound.player1Choice ? 2 : 1;
        io.emit("waiting-for-player", {
          waitingFor: waitingForPlayer
        });
      }
    }
  });
  
  // Manejar desconexión
  socket.on("disconnect", () => {
    console.log(`Cliente desconectado: ${socket.id}`);
    
    // Verificar qué jugador se desconectó y limpiarlo
    if (gameState.player1 === socket.id) {
      gameState.player1 = null;
      console.log("Jugador 1 desconectado");
    } else if (gameState.player2 === socket.id) {
      gameState.player2 = null;
      console.log("Jugador 2 desconectado");
    }
    
    // Resetear el juego
    resetRound();
    
    // Notificar actualización de jugadores
    const connectedCount = getConnectedPlayersCount();
    io.emit("players-update", {
      count: connectedCount
    });
  });
});

// Ruta para cambio de pantalla (mantenida del código original)
app.post("/change-screen", (req, res) => {
  io.emit("next-screen");
  res.send({ message: "Cambio de pantalla exitoso" });
});

httpServer.listen(5050, () =>
  console.log(`Servidor ejecutándose en http://localhost:${5050}`)
);