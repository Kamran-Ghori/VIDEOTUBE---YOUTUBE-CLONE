import  jwt  from "jsonwebtoken";
import async_handler from "../utilis/async_handler.js";
import ApiError from "../utilis/api_error.js";
import { User } from "../models/user.model.js";


const verify = async_handler(async(req,res,next)=>{
    const token=req.cookies?.Access_Token || req.header("Authorization")?.replace("Bearer ", "");
    if(!token){
        throw new ApiError(404,"ACCESS TOEKN MISSING");
    }
    const token_data= await jwt.verify(token,process.env.ACCESS_TOKEN_SECRET);
    
    const user=await User.findById(token_data._id);
    if(!user){
      throw new ApiError(404,"INVALID ACCESS TOKEN");
    }
    req.user=user;

    
    next();
})
export default verify;