import { Message } from './types';

interface MessageDisplayProps {
  message: Message;
}

const MessageDisplay = ({ message }: MessageDisplayProps) => {
  if (!message.text) return null;

  return (
    <div 
      className={`mb-4 p-3 rounded-lg ${
        message.type === 'error' 
          ? 'bg-red-900/20 text-red-300 border border-red-800' 
          : 'bg-green-900/20 text-green-300 border border-green-800'
      }`}
    >
      {message.text}
    </div>
  );
};

export default MessageDisplay;
