const Course = require("../models/Course");
const { readPlaylist, sendError } = require("../utils/playlist");

exports.importPlaylist = async (req, res) => {
  try {
    const data = await readPlaylist(req.body?.playlistUrl);
    const user = req.user._id;
    const prior = await Course.findOne({ user, playlistId: data.playlistId });
    if (prior) return res.json({ success: true, course: prior });
    const course = await Course.create({ ...data, user });
    return res.status(201).json({ success: true, course });
  } catch (error) {
    return sendError(res, error);
  }
};

exports.getMyCourses = async (req, res) => {
  try {
    const courses = await Course.find({
      user: req.user._id,
    }).sort({ createdAt: -1 });

    return res.json(courses);
  } catch (err) {
    return res.status(500).json({
      message: err.message,
    });
  }
};

exports.getSingleCourse = async (req, res) => {
  try {
    const course = await Course.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!course) {
      return res.status(404).json({
        message: "Course not found",
      });
    }

    return res.json(course);
  } catch (err) {
    return res.status(500).json({
      message: err.message,
    });
  }
};

exports.toggleVideoComplete = async (req, res) => {
  try {
    const { courseId, videoId } = req.params;

    const course = await Course.findOne({
      _id: courseId,
      user: req.user._id,
    });

    if (!course) {
      return res.status(404).json({
        message: "Course not found",
      });
    }

    const video = course.videos.id(videoId);

    if (!video) {
      return res.status(404).json({
        message: "Video not found",
      });
    }

    video.completed = !video.completed;
    video.watchedAt = video.completed ? new Date() : null;

    const completedVideos = course.videos.filter(
      (item) => item.completed
    ).length;

    course.progress =
      course.totalVideos > 0
        ? Math.round((completedVideos / course.totalVideos) * 100)
        : 0;

    await course.save();

    return res.json(course);
  } catch (err) {
    console.error("TOGGLE VIDEO ERROR:", err);
    return res.status(500).json({
      message: err.message,
    });
  }
};

exports.saveNote = async (req, res) => {
  const {note} = req.body || {};
  if (typeof note !== "string" || note.length > 3000) {
    return res.status(400).json({message:"Use up to 3,000 characters."});
  }
  const {courseId,videoId} = req.params;
  try {
    const result = await Course.updateOne(
      {_id:courseId, user:req.user._id, "videos._id":videoId},
      {$set:{"videos.$.note":note}}, {runValidators:true}
    );
    if (!result.matchedCount) return res.status(404).json({message:"Lesson unavailable."});
    res.json({note});
  } catch (err) {
    res.status(err.name === "CastError" ? 400 : 500).json({message:"Could not save note."});
  }
};
