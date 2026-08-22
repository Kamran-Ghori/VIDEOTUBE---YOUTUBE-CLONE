import async_handler from "../utilis/async_handler.js";
import ApiError from "../utilis/api_error.js";
import ApiResponse from "../utilis/api_response.js";


const healthcheck=async_handler(async(req,res)=>{
        res.status(200).json(new ApiResponse(200,{},`Backend is working find`));
})

export {healthcheck};

