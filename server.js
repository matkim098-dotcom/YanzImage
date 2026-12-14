
const express = require("express");
const cors = require("cors");
const Replicate = require("replicate");

const app = express();

app.use(cors());
app.use(express.json({ limit: "15mb" }));

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN
});

app.get("/", (req, res) => {
  res.send("NEON UHD STUDIO API is running!");
});

app.post("/enhance", async (req, res) => {
  try {
    const { image } = req.body;

    if (!image || !image.startsWith("data:image/")) {
      return res.status(400).json({
        error: "Invalid image"
      });
    }

    const output = await replicate.run(
      "nightmareai/real-esrgan",
      {
        input: {
          image: image,
          scale: 2,
          face_enhance: false
        }
      }
    );

    res.json({ output });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Image enhancement failed"
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`NEON UHD API running on port ${PORT}`);
});
