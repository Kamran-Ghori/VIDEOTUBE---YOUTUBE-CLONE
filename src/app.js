import express from "express"
const app = express();
import cors from "cors"
import cookie_parser from "cookie-parser"
export default app;



app.use(cors({
    origin:process.env.CORS_ORIGIN,
    credentials: true
}));

app.use(express.json({limit:"16kb" }));
app.use(express.urlencoded({extended:true , limit:"16kb" }));
app.use(express.static("public"));
app.use(cookie_parser());


import router_user from "./routes/user.routes.js";
import router_video from "./routes/video.router.js";
import router_playlist from "./routes/playlist.routes.js"
import router_comment from "./routes/comment.route.js"

app.use("/users",router_user);

app.use("/video",router_video);

app.use("/playlist",router_playlist);

app.use("/comment",router_comment);

