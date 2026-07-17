import { readFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import express from "express";
import dotenv from "dotenv";
import mongoose from "mongoose";

import connectDB from "./config/db.js";
import Url from "./models/Url.js";

dotenv.config();

console.log("Mongo URI:", process.env.MONGO_URI);

const app = express();

const PORT = process.env.PORT || 3002;

app.use(express.static("public"));
app.use(express.urlencoded({ extended: true }));

// Home Page
app.get("/", async (req, res) => {
    try {
        const file = await readFile(path.join("views", "index.html"));

        const links = await Url.find().sort({ createdAt: -1 });

        const content = file
            .toString()
            .replaceAll(
                "{{shortened_urls}}",
                links
                    .map(
                        (link) => `
<li>
    <a href="/${link.shortCode}" target="_blank">
        ${req.headers.host}/${link.shortCode}
    </a>
    → ${link.originalUrl}
</li>`
                    )
                    .join("")
            );

        res.send(content);
    } catch (error) {
        console.error(error);
        res.status(500).send("Internal Server Error");
    }
});

// Create Short URL
app.post("/", async (req, res) => {
    console.log("POST ROUTE HIT");
    console.log(req.body);

    try {
        const { url, shortCode } = req.body;

        const finalShortCode =
            shortCode || crypto.randomBytes(4).toString("hex");

        const existing = await Url.findOne({
            shortCode: finalShortCode,
        });

        if (existing) {
            return res
                .status(400)
                .send("Short code already exists.");
        }

        const newUrl = await Url.create({
            originalUrl: url,
            shortCode: finalShortCode,
        });

        console.log("Inserted document:");
        console.log(newUrl);

        res.redirect("/");
    } catch (error) {
        console.error(error);
        res.status(500).send("Internal Server Error");
    }
});

// Redirect
app.get("/:shortCode", async (req, res) => {
    try {
        const { shortCode } = req.params;

        const url = await Url.findOne({ shortCode });

        if (!url) {
            return res.status(404).send("Short URL not found");
        }

        await Url.findByIdAndUpdate(url._id, {
            $inc: { clicks: 1 },
        });

        res.redirect(url.originalUrl);
    } catch (error) {
        console.error(error);
        res.status(500).send("Internal Server Error");
    }
});

await connectDB();

console.log("Connected DB:", mongoose.connection.name);
console.log("Host:", mongoose.connection.host);
console.log("Port:", mongoose.connection.port);

const admin = mongoose.connection.db.admin();
const result = await admin.listDatabases();

console.log(result.databases);

console.log("Connected DB:", mongoose.connection.name);
console.log("Host:", mongoose.connection.host);

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});