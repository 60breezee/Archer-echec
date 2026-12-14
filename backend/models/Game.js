const mongoose = require("mongoose");
const { GAME_MODES, GAME_STATUS } = require("../utils/constants");

const moveSchema = new mongoose.Schema(
  {
    from: String,
    to: String,
    san: String,
    lan: String,
    piece: String,
    color: String,
    flags: String,
    promotion: String,
    fenAfter: String,
    moveNumber: Number,
    playedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const chatMessageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    username: String,
    message: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const gameSchema = new mongoose.Schema(
  {
    mode: {
      type: String,
      enum: Object.values(GAME_MODES),
      required: true
    },
    status: {
      type: String,
      enum: Object.values(GAME_STATUS),
      default: GAME_STATUS.ONGOING
    },
    isRated: {
      type: Boolean,
      default: false
    },
    whitePlayer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    blackPlayer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    aiLevel: {
      type: Number,
      default: null
    },
    opening: {
      type: String,
      default: ""
    },
    currentFen: {
      type: String,
      required: true
    },
    pgn: {
      type: String,
      default: ""
    },
    moves: [moveSchema],
    result: {
      winner: {
        type: String,
        enum: ["white", "black", "draw", null],
        default: null
      },
      termination: {
        type: String,
        default: ""
      },
      reason: {
        type: String,
        default: ""
      },
      score: {
        type: String,
        default: "*"
      },
      ratingChange: {
        white: { type: Number, default: null },
        black: { type: Number, default: null }
      }
    },
    clocks: {
      initialMs: {
        type: Number,
        default: 300000
      },
      incrementMs: {
        type: Number,
        default: 0
      },
      whiteRemainingMs: {
        type: Number,
        default: 300000
      },
      blackRemainingMs: {
        type: Number,
        default: 300000
      },
      activeColor: {
        type: String,
        default: "w"
      },
      lastTickAt: {
        type: Date,
        default: Date.now
      }
    },
    chat: [chatMessageSchema]
  },
  {
    timestamps: true
  }
);

gameSchema.index({ whitePlayer: 1, createdAt: -1 });
gameSchema.index({ blackPlayer: 1, createdAt: -1 });
gameSchema.index({ mode: 1, status: 1 });

module.exports = mongoose.model("Game", gameSchema);
