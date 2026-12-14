from flask import Flask, render_template, request, jsonify
import random
import sys
from pathlib import Path

print("WEB APP FILE STARTED")

# Locate the original project folder
PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

# Import original project algorithms
import dc_common as dc


app = Flask(__name__)


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/transmit", methods=["POST"])
def transmit():

    payload = request.get_json(silent=True) or {}

    data = payload.get("data", dc.SAMPLE_DATA)
    method = payload.get("injection", "none")

    # Validate sensor data
    error = dc.validate_data(data)

    if error:
        return jsonify({"error": error}), 400

    # Select error injection method
    injection_methods = {
        "none": dc.INJ_NONE,
        "bitflip": dc.INJ_BITFLIP,
        "substitute": dc.INJ_SUBST,
        "insert": dc.INJ_INSERT
    }

    if method not in injection_methods:
        return jsonify({"error": "Invalid injection method"}), 400

    try:
        # Sender: calculate detection values
        controls = dc.compute_all(data)

        # Gateway: inject error
        corrupted, info, positions = dc.inject(
            injection_methods[method],
            data,
            random.Random()
        )

        # Build and parse packet
        packet = dc.build_packet("SENSOR01", corrupted, controls)

        sensor_id, received_data, received_controls, _ = (
            dc.parse_packet(packet)
        )

        # Receiver: check received data
        results = dc.check_all(received_data, received_controls)

        parity = results[dc.M_PARITY]
        two_d = results[dc.M_2D]
        hamming = results[dc.M_HAMMING]

        return jsonify({
            "sensor_id": sensor_id,
            "original_data": data,
            "received_data": received_data,
            "corrupted_data": corrupted,
            "injection": method,
            "injection_info": info,
            "changed_positions": positions,
            "packet": packet,

            "results": {
                "parity": {
                    "ok": parity["ok"],
                    "details": parity["detail"]
                },
                "two_d": {
                    "ok": two_d["ok"],
                    "details": two_d["detail"],
                    "corrected_data": two_d.get("corrected")
                },
                "hamming": {
                    "ok": hamming["ok"],
                    "details": hamming["detail"],
                    "correction": hamming["correction"],
                    "corrected_data": hamming["corrected_data"]
                }
            }
        })

    except (ValueError, RuntimeError) as error:
        return jsonify({"error": str(error)}), 400


if __name__ == "__main__":
    print("IoT Error Detection Web Interface")
    print("Open http://127.0.0.1:3000 in your browser")

    app.run(host="127.0.0.1", port=3000, debug=False)