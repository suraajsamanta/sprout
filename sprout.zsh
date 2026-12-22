# Optional, only affects the shell where you source this file.
autoload -Uz add-zsh-hook
typeset -g _sprout_path="${${(%):-%x}:A:h}/sprout.py"
typeset -g _sprout_cmd=''
_sprout_before() {
  [[ $1 == sprout_off* || $1 == *sprout.py* ]] && return 0
  _sprout_cmd="$1"
  if [[ ${SPROUT_PRIVATE:-0} == 1 ]]; then _sprout_cmd="${1%% *}"; fi
  print -rn -- "$_sprout_cmd" | command python3 "$_sprout_path" notify 2>/dev/null || true
}
_sprout_after() {
  local rc=$?
  if [[ -n $_sprout_cmd ]]; then
    print -rn -- "$_sprout_cmd" | command python3 "$_sprout_path" notify "$rc" 2>/dev/null || true
    _sprout_cmd=''
  fi
  return 0
}
sprout_off() {
  add-zsh-hook -d preexec _sprout_before
  add-zsh-hook -d precmd _sprout_after
  _sprout_cmd=''
}
add-zsh-hook preexec _sprout_before
add-zsh-hook precmd _sprout_after
