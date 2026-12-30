
const getProfile = async (req, res) => {
    try {
        res.status(200).json({
            success: true,
            message: "Profile fetched successfully.",
            user: req.user,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch profile.",
        });
    }
};

const updateProfile = async (req, res) => {
    try {
        const { name } = req.body;

        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid name.",
            });
        }

       const trimmedName = name.trim();

if (trimmedName.length < 2 || trimmedName.length > 50) {
    return res.status(400).json({
        success: false,
        message: "Name must be between 2 and 50 characters."
    });
}

req.user.name = trimmedName;
        await req.user.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully.",
            user: req.user,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to update profile.",
        });
    }
};

module.exports = { getProfile, updateProfile };
