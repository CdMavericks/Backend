//backend / server.js
import express from "express";
import cors from "cors";
import mysql from "mysql2/promise";
import { v2 as cloudinary } from "cloudinary";
import dotenv from "dotenv";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json({ limit: "25mb" })); // allow large image payloads

// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Configure MySQL
const db = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    port: process.env.DB_PORT,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    ssl: {
        rejectUnauthorized: false,
    },
});

// Endpoint to upload images and save URLs
app.post("/enroll", async (req, res) => {
    try {
        const { images, userId, usn } = req.body;
        if (!images || !userId) {
            return res.status(400).json({ error: "Missing images or userId" });
        }

        const poseNames = ["frontal", "left", "right", "up", "down"];
        const uploadedUrls = {};

        for (let i = 0; i < images.length; i++) {
            const pose = poseNames[i];
            const base64 = images[i];
            const uploadResult = await cloudinary.uploader.upload(base64, {
                folder: `face_enrollments/${userId}`,
                public_id: `${pose}_${Date.now()}`,
            });
            uploadedUrls[pose] = uploadResult.secure_url;
        }

        // Save to MySQL
        await db.query(
            `INSERT INTO enrollments (user_id, url_frontal, url_left, url_right, url_up, url_down,USN)
       VALUES (?, ?, ?, ?, ?, ?,?)
       ON DUPLICATE KEY UPDATE
         url_frontal = VALUES(url_frontal),
         url_left = VALUES(url_left),
         url_right = VALUES(url_right),
         url_up = VALUES(url_up),
         url_down = VALUES(url_down)`,
            [
                userId,
                uploadedUrls.frontal,
                uploadedUrls.left,
                uploadedUrls.right,
                uploadedUrls.up,
                uploadedUrls.down,
                usn,
            ]
        );

        res.json({ status: "success", urls: uploadedUrls });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
