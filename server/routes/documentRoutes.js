import express from "express";
import upload  from "../middleware/multerMiddleware.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { uploadLimiter } from "../middleware/rateLimits.js";
import {
  uploadDocument,
  getDocuments,
  getDocument,
  deleteDocument,
  updateDocument,
} from "../controllers/documentController.js";

const router = express.Router();

router.use(authenticate);

router.post("/upload", uploadLimiter, upload.single("file"), uploadDocument);
router.get("/", getDocuments);
router.get("/:id", getDocument);
router.delete("/:id", deleteDocument);
router.put("/:id", updateDocument);

export default router;
