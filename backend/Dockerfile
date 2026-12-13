# The review API runs inside the official Hermes image, so it can call the hermes CLI for the three agents.
FROM nousresearch/hermes-agent:latest
USER root
COPY requirements.txt /opt/api/requirements.txt
RUN /opt/hermes/.venv/bin/python -m venv /opt/api/venv \
 && /opt/api/venv/bin/pip install --no-cache-dir -r /opt/api/requirements.txt
COPY app /opt/api/app
COPY hermes /opt/api/hermes
COPY start.sh /opt/api/start.sh
RUN chmod 755 /opt/api/start.sh
WORKDIR /opt/api
# The image's entrypoint sets up /opt/data and drops to the hermes user before running this.
CMD ["/opt/api/start.sh"]
