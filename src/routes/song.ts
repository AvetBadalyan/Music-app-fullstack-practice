import { Router } from 'express';
import { SongController } from '../controllers/song';
import { validateId } from '../middlewares/idValidator';
import { validateRequest } from '../middlewares/validateRequest';
import {
  SearchSongDto,
  CreateSongDto,
  CreateSongUploadUrlDto,
} from '../dto/song.dto';
import { requireAdmin } from '../middlewares/requireAdmin';

const router = Router();
const songController = new SongController();

// Creating a song takes two requests: the browser gets a signed URL, uploads
// the audio straight to storage, then sends the song's details.
router.post(
  '/upload-url',
  requireAdmin,
  validateRequest(CreateSongUploadUrlDto),
  songController.createUploadUrl,
);
router.post(
  '/',
  requireAdmin,
  validateRequest(CreateSongDto),
  songController.create,
);

router.get('/', songController.getAll);
router.get(
  '/search',
  validateRequest(SearchSongDto),
  songController.searchByTitle,
);
router.get('/:id', validateId, songController.getById);
router.delete('/:id', requireAdmin, validateId, songController.delete);

export { router as songRouter };
