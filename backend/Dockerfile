# The review API runs inside the official Hermes image, so it can call the hermes CLI for the three agents.
# Built from the repository root (it also takes the collector from dashboard/): see wrangler.jsonc and docker-compose.yml.
FROM nousresearch/hermes-agent:latest
USER root
COPY backend/requirements.txt /opt/api/requirements.txt
RUN /opt/hermes/.venv/bin/python -m venv /opt/api/venv \
 && /opt/api/venv/bin/pip install --no-cache-dir -r /opt/api/requirements.txt
# The collector (no AI; reads the permitted sources): step 1 of the Evidence Analyst's run. Same code as on the Mac.
COPY dashboard/scripts/collect /opt/collector/scripts/collect
# The inbox loader also reads the site's codes (actors, action types).
COPY dashboard/src/lib/model.js /opt/collector/src/lib/model.js
RUN cd /opt/collector && npm install --no-save --no-audit --no-fund papaparse@5.7.1 >/dev/null
COPY backend/app /opt/api/app
COPY backend/hermes /opt/api/hermes
COPY backend/start.sh /opt/api/start.sh
RUN chmod 755 /opt/api/start.sh

# The three agent profiles are made here, at build time, so a container start does no Hermes setup. The image's own
# entrypoint (plugins, bundled skills, gateways, dashboard) is skipped: our agents run with every tool off and need
# none of it, and on a small Cloudflare instance it took minutes on every cold start.
USER hermes
ENV HOME=/opt/data
RUN for p in evidence-analyst research-synthesist business-strategist; do \
      hermes profile create "$p" >/dev/null && cp "/opt/api/hermes/profiles/$p/SOUL.md" "/opt/data/profiles/$p/SOUL.md"; \
    done
WORKDIR /opt/api
ENTRYPOINT ["/opt/api/start.sh"]
CMD []
