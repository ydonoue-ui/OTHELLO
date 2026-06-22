import { supabase } from "./supabase.js";

let lastPlayerBlack = null;
let lastPlayerWhite = null;

let roomId = null;
let myColor = null;          // "black" or "white"
const SIZE = 8;
const board = [];
let currentPlayer = "black";

const boardElm = document.getElementById("board");
const turnElm = document.getElementById("turn");

const replayBtn = document.getElementById("replayBtn");
replayBtn.style.display = "none";

const directions = [
  [-1, -1], [0, -1], [1, -1],
  [-1,  0],          [1,  0],
  [-1,  1], [0,  1], [1,  1]
];

// 盤面初期化
for (let y = 0; y < SIZE; y++) {
  board[y] = [];
  for (let x = 0; x < SIZE; x++) {
    board[y][x] = null;
  }
}

// 初期配置
board[3][3] = "white";
board[3][4] = "black";
board[4][3] = "black";
board[4][4] = "white";

render();

document.getElementById("createRoom").addEventListener("click", createRoom);
document.getElementById("joinRoom").addEventListener("click", joinRoom);

replayBtn.addEventListener("click", async () => {
  resetGame();

  // ★ 再戦時も Supabase に同期する
  if (roomId) {
    await supabase
      .from("rooms")
      .update({
        board: board,
        current_player: "black"   // ← 再戦は黒から
      })
      .eq("id", roomId);
  }

  replayBtn.style.display = "none";
});

function render() {
  boardElm.innerHTML = "";

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {

      const cell = document.createElement("div");
      cell.className = "cell";

      if (board[y][x] === null && canPlaceStone(x, y, currentPlayer)) {
        cell.classList.add("hint");
      }

      cell.addEventListener("click", () => {
        placeStone(x, y);
      });

      if (board[y][x]) {
        const stone = document.createElement("div");
        stone.className = `stone ${board[y][x]}`;
        cell.appendChild(stone);
      }

      boardElm.appendChild(cell);
    }
  }

  turnElm.textContent = currentPlayer === "black" ? "黒のターン" : "白のターン";
  updateScore();
}

function updateScore() {
  let blackCount = 0;
  let whiteCount = 0;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (board[y][x] === "black") blackCount++;
      if (board[y][x] === "white") whiteCount++;
    }
  }

  document.getElementById("score").textContent = `黒:${blackCount} 白:${whiteCount}`;
}

async function placeStone(x, y) {

  if (roomId && myColor !== currentPlayer) {
    alert("あなたのターンではありません");
    return;
  }

  if (!canPlaceStone(x, y, currentPlayer)) return;

  flipStones(x, y, currentPlayer);
  board[y][x] = currentPlayer;

  currentPlayer = currentPlayer === "black" ? "white" : "black";

  if (countValidMoves(currentPlayer) === 0) {
    alert(`${currentPlayer === "black" ? "黒" : "白"}は置ける場所がありません\nパスします`);
    currentPlayer = currentPlayer === "black" ? "white" : "black";
  }

  if (roomId) {
    const { error } = await supabase
      .from("rooms")
      .update({
        board: board,
        current_player: currentPlayer
      })
      .eq("id", roomId);

    if (error) console.error(error);
  }

  render();
  checkGameEnd();
}

function canPlaceStone(x, y, color) {
  if (board[y][x] !== null) return false;

  const enemy = color === "black" ? "white" : "black";

  for (const [dx, dy] of directions) {
    let nx = x + dx;
    let ny = y + dy;
    let foundEnemy = false;

    while (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE) {
      if (board[ny][nx] === enemy) {
        foundEnemy = true;
      } else if (board[ny][nx] === color) {
        if (foundEnemy) return true;
        break;
      } else break;

      nx += dx;
      ny += dy;
    }
  }
  return false;
}

function flipStones(x, y, color) {
  const enemy = color === "black" ? "white" : "black";

  for (const [dx, dy] of directions) {
    let nx = x + dx;
    let ny = y + dy;
    const stones = [];

    while (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE) {
      if (board[ny][nx] === enemy) {
        stones.push([nx, ny]);
      } else if (board[ny][nx] === color) {
        for (const [sx, sy] of stones) board[sy][sx] = color;
        break;
      } else break;

      nx += dx;
      ny += dy;
    }
  }
}

function countValidMoves(color) {
  let count = 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (canPlaceStone(x, y, color)) count++;
    }
  }
  return count;
}

function resetGame() {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      board[y][x] = null;
    }
  }

  board[3][3] = "white";
  board[3][4] = "black";
  board[4][3] = "black";
  board[4][4] = "white";

  currentPlayer = "black";
  render();
}

async function createRoom() {

  roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
  document.getElementById("roomId").value = roomId;

  myColor = "black";

  const { error } = await supabase
    .from("rooms")
    .insert({
      id: roomId,
      board: board,
      current_player: "black",
      player_black: "host",
      player_white: null
    });

  if (error) {
    alert("部屋作成失敗\n" + error.message);
    return;
  }

  alert(`部屋を作成しました！\nあなたの色: 黒`);

  subscribeRoom();
}

async function joinRoom() {

  roomId = document.getElementById("roomId").value.trim().toUpperCase();
  myColor = "white";

  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("id", roomId)
    .single();

  if (!data) {
    alert("部屋が見つかりません");
    return;
  }

  if (data.player_white !== null) {
    alert("白はすでに埋まっています。");
    return;
  }

  const updateData = { player_white: "guest" };

  await supabase
    .from("rooms")
    .update(updateData)
    .eq("id", roomId);

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      board[y][x] = data.board[y][x];
    }
  }

  currentPlayer = data.current_player;

  render();
  subscribeRoom();

  alert(`参加しました！\nあなたの色: 白`);
}

function subscribeRoom() {

  supabase
    .channel(`room_${roomId}`, {
      config: {
        broadcast: { self: false }
      }
    })
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "rooms",
        filter: `id=eq.${roomId}`
      },
      payload => {

        const data = payload.new;

        // ★ 参加通知（前回と違う時だけ）
        if (myColor === "black") {
          if (lastPlayerWhite === null && data.player_white !== null) {
            alert("白が参加しました！");
          }
        }

        if (myColor === "white") {
          if (lastPlayerBlack === null && data.player_black !== null) {
            alert("黒が参加しました！");
          }
        }

        // ★ 今回の状態を保存
        lastPlayerBlack = data.player_black;
        lastPlayerWhite = data.player_white;

        // 盤面同期
        for (let y = 0; y < SIZE; y++) {
          for (let x = 0; x < SIZE; x++) {
            board[y][x] = data.board[y][x];
          }
        }

        currentPlayer = data.current_player;
        render();
        checkGameEnd();
      }
    )
    .subscribe();
}


// ★ 勝敗判定
function checkGameEnd() {
  const blackMoves = countValidMoves("black");
  const whiteMoves = countValidMoves("white");

  if (blackMoves === 0 && whiteMoves === 0) {

    let blackCount = 0;
    let whiteCount = 0;

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (board[y][x] === "black") blackCount++;
        if (board[y][x] === "white") whiteCount++;
      }
    }

    if (blackCount > whiteCount) {
      alert(`黒の勝ち！\n黒:${blackCount} 白:${whiteCount}`);
    } else if (whiteCount > blackCount) {
      alert(`白の勝ち！\n黒:${blackCount} 白:${whiteCount}`);
    } else {
      alert(`引き分け！\n黒:${blackCount} 白:${whiteCount}`);
    }

    replayBtn.style.display = "inline-block";
  }
}
