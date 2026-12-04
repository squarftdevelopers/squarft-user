import { createAudioPlayer } from "expo-audio";

export function playSoundEffect(source, volume) {
    const player = createAudioPlayer(source, { updateInterval: 100 });
    const subscription = player.addListener("playbackStatusUpdate", (status) => {
        if (status.didJustFinish || status.error) {
            release();
        }
    });

    function release() {
        subscription.remove();
        player.remove();
    }

    try {
        player.volume = volume;
        player.play();
    } catch (error) {
        release();
        throw error;
    }
}
