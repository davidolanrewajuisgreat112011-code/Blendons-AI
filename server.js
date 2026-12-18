const express = require("express");
const cors = require("cors");
const { GoogleGenAI } = require("@google/genai");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

// =========================
// DATABASE
// =========================

const db = new Database("users.db");

db.prepare(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )
`).run();

console.log("Database ready.");

// =========================
// GEMINI AI
// =========================

console.log(
    "Gemini API key loaded:",
    !!process.env.GEMINI_API_KEY
);

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

// =========================
// MIDDLEWARE
// =========================

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// =========================
// SIGN UP
// =========================

app.post("/signup", async (req, res) => {

    try {

        const { username, email, password } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please fill in all fields."
            });
        }

        const existingUser = db.prepare(
            "SELECT * FROM users WHERE email = ?"
        ).get(email);

        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: "An account with this email already exists."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        db.prepare(`
            INSERT INTO users (username, email, password)
            VALUES (?, ?, ?)
        `).run(username, email, hashedPassword);

        res.json({
            success: true,
            message: "Account created successfully!"
        });

    } catch (error) {

        console.error("Signup error:", error);

        res.status(500).json({
            success: false,
            message: "Could not create account."
        });

    }

});

// =========================
// LOG IN
// =========================

app.post("/login", async (req, res) => {
console.log("LOGIN REQUEST RECEIVED");
    try {

        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please enter your email and password."
            });
        }

        const user = db.prepare(
            "SELECT * FROM users WHERE email = ?"
        ).get(email);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const passwordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordCorrect) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        res.json({
            success: true,
            message: "Login successful!",
            username: user.username
        });

    } catch (error) {

        console.error("Login error:", error);

        res.status(500).json({
            success: false,
            message: "Could not log in."
        });

    }

});

// =========================
// BLENDONS AI
// =========================

app.post("/api/chat", async (req, res) => {

    try {

        const message = req.body.message;

        console.log("MESSAGE RECEIVED:", message);

        if (!message) {
            return res.status(400).json({
                error: "Please enter a message."
            });
        }
          console.log("SENDING MESSAGE TO GEMINI...");
        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: message
        });
        console.log("GEMINI RESPONDED!");

        res.json({
            reply: response.text
        });

    } catch (error) {

        console.error("Gemini error:", error);

        res.status(500).json({
            error: "Blendons AI could not respond."
        });

    }

});

// =========================
// START SERVER
// =========================

app.listen(PORT, () => {

    console.log(
        `Blendons is running at http://localhost:${PORT}`
    );

});