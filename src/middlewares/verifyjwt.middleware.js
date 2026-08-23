import  jwt  from "jsonwebtoken";
import async_handler from "../utilis/async_handler.js";
import ApiError from "../utilis/api_error.js";
import { User } from "../models/user.model.js";

const verify = async_handler(async(req,res,next)=>{
    const token=req.cookies?.Access_Token || req.header("Authorization")?.replace("Bearer ", "");
    if(!token){
      throw new ApiError(401,"Access token is required.");
    }
    if (!process.env.ACCESS_TOKEN_SECRET) {
      throw new ApiError(500, "Authentication is not configured.");
    }
    const token_data= jwt.verify(token,process.env.ACCESS_TOKEN_SECRET);
    
    const user=await User.findById(token_data._id);
    if(!user){
      throw new ApiError(401,"Invalid or expired access token.");
    }
    req.user=user;

    
    next();
})
export default verify;