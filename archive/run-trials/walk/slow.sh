# Probe each tree on push's ahead and paces and feet's ahead and paces: slow.sh <tree>...
P=man-balance-push-mxmiut2u; F=man-balance-feet-mxkcymzr
for t in "$@"; do
  for spec in "$P:" "$P:paces" "$F:ahead" "$F:paces"; do T=${spec%%:*}; c=${spec#*:}
    bash .tmp/walk/probecell.sh $T $t $c 2>&1 | tail -2 | cut -c1-300
  done
done
