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
import router_subscription from "./routes/subscription.route.js"
import router_tweet from "./routes/tweet.route.js"
import router_likes from "./routes/like.route.js"
import router_dashboard from "./routes/dashboard.route.js"
import router_health from "./routes/health.route.js";
import ApiError from "./utilis/api_error.js";
import errorHandler from "./middlewares/error.middleware.js";

app.use("/users",router_user);

app.use("/video",router_video);

app.use("/playlist",router_playlist);

app.use("/comment",router_comment);

app.use("/subscription",router_subscription);

app.use("/tweet",router_tweet);

app.use("/likes",router_likes);

app.use("/dashboard",router_dashboard);

app.use("/health",router_health);

app.use((req, res, next) => {
    next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found.`));
});

app.use(errorHandler);


