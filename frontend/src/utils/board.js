// Utilitaires d'affichage de l'échiquier (aucune règle de jeu ici).
export function findKingSquare(chess, color) {
  const board = chess.board();

  for (let rank = 0; rank < 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) {
      const cell = board[rank][file];
      if (cell && cell.type === "k" && cell.color === color) {
        return cell.square;
      }
    }
  }

  return "";
}
