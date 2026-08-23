const async_handler=(fun)=> async (req,res,next)=>{
    try {
       return await fun(req,res,next);
    } catch (error) {
       return next(error);
    }
}

export default async_handler;